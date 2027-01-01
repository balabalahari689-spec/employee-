const { ForbiddenError, UnauthorizedError } = require('../utils/errors');
const { getDb } = require('../config/sqlite');
const { ROLES } = require('../config/constants');

function authorize(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return next(new UnauthorizedError());
    }
    if (!allowedRoles.includes(req.user.role)) {
      return next(new ForbiddenError(`Role "${req.user.role}" is not authorized for this resource.`));
    }
    return next();
  };
}

/**
 * Checks whether the current user can access a specific employee record.
 * - admin: all employees
 * - manager: themselves or direct reports (employees where manager_id = manager's employeeId)
 * - employee: only themselves
 */
function canAccessEmployee(user, targetEmployeeId) {
  const targetId = Number(targetEmployeeId);
  if (!user || Number.isNaN(targetId)) return false;
  if (user.role === ROLES.ADMIN) return true;
  if (user.employeeId && user.employeeId === targetId) return true;
  if (user.role === ROLES.MANAGER && user.employeeId) {
    const db = getDb();
    const row = db
      .prepare('SELECT id FROM employees WHERE id = ? AND manager_id = ?')
      .get(targetId, user.employeeId);
    return Boolean(row);
  }
  return false;
}

/**
 * Checks whether the current user can manage (mark attendance, set goals/KPIs,
 * submit manager feedback, review, approve leave) a specific employee.
 */
function canManageEmployee(user, targetEmployeeId) {
  const targetId = Number(targetEmployeeId);
  if (!user || Number.isNaN(targetId)) return false;
  if (user.role === ROLES.ADMIN) return true;
  if (user.role === ROLES.MANAGER && user.employeeId) {
    if (user.employeeId === targetId) return false; // managers cannot approve/review themselves
    const db = getDb();
    const row = db
      .prepare('SELECT id FROM employees WHERE id = ? AND manager_id = ?')
      .get(targetId, user.employeeId);
    return Boolean(row);
  }
  return false;
}

function getManagedEmployeeIds(managerEmployeeId) {
  const db = getDb();
  return db
    .prepare('SELECT id FROM employees WHERE manager_id = ?')
    .all(managerEmployeeId)
    .map((r) => r.id);
}

module.exports = {
  authorize,
  canAccessEmployee,
  canManageEmployee,
  getManagedEmployeeIds,
};
