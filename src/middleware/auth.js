const { verifyAccessToken } = require('../utils/jwt');
const { UnauthorizedError } = require('../utils/errors');
const { getDb } = require('../config/sqlite');

const AUTH_COOKIE_NAME = 'auth_token';

function extractToken(req) {
  if (req.cookies && req.cookies[AUTH_COOKIE_NAME]) {
    return req.cookies[AUTH_COOKIE_NAME];
  }
  const authHeader = req.get('Authorization');
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  return null;
}

function authenticate(req, res, next) {
  const token = extractToken(req);
  if (!token) {
    return next(new UnauthorizedError('Authentication token missing. Please log in.'));
  }

  let decoded;
  try {
    decoded = verifyAccessToken(token);
  } catch (err) {
    const message =
      err.name === 'TokenExpiredError'
        ? 'Your session has expired. Please log in again.'
        : 'Invalid authentication token. Please log in again.';
    return next(new UnauthorizedError(message));
  }

  try {
    const db = getDb();
    const user = db
      .prepare(
        `SELECT u.id, u.email, u.role, u.is_active,
                e.id AS employee_id, e.employee_code, e.first_name, e.last_name,
                e.department_id, e.manager_id, e.status AS employee_status,
                d.name AS department_name
         FROM users u
         LEFT JOIN employees e ON e.user_id = u.id
         LEFT JOIN departments d ON d.id = e.department_id
         WHERE u.id = ?`
      )
      .get(decoded.sub);

    if (!user || !user.is_active) {
      return next(new UnauthorizedError('Account is inactive or no longer exists.'));
    }

    req.user = {
      id: user.id,
      email: user.email,
      role: user.role,
      employeeId: user.employee_id || null,
      employeeCode: user.employee_code || null,
      fullName: user.first_name ? `${user.first_name} ${user.last_name}` : user.email,
      firstName: user.first_name || '',
      lastName: user.last_name || '',
      departmentId: user.department_id || null,
      departmentName: user.department_name || null,
      managerId: user.manager_id || null,
    };

    return next();
  } catch (err) {
    return next(err);
  }
}

function optionalAuth(req, res, next) {
  const token = extractToken(req);
  if (!token) return next();
  return authenticate(req, res, (err) => {
    if (err) {
      req.user = null;
    }
    next();
  });
}

module.exports = {
  AUTH_COOKIE_NAME,
  authenticate,
  optionalAuth,
};
