const crypto = require('crypto');
const { getDb } = require('../config/sqlite');
const { comparePassword, hashPassword } = require('../utils/password');
const { signAccessToken, parseDurationMs } = require('../utils/jwt');
const { UnauthorizedError, NotFoundError, ValidationError } = require('../utils/errors');
const config = require('../config/env');

async function authenticateUser({ email, password, rememberMe = false }) {
  const db = getDb();
  const user = db
    .prepare(
      `SELECT u.id, u.email, u.password_hash, u.role, u.is_active,
              e.id AS employee_id, e.employee_code, e.first_name, e.last_name,
              e.department_id, e.designation, e.status AS employee_status,
              d.name AS department_name
       FROM users u
       LEFT JOIN employees e ON e.user_id = u.id
       LEFT JOIN departments d ON d.id = e.department_id
       WHERE u.email = ?`
    )
    .get(String(email).trim().toLowerCase());

  if (!user) {
    throw new UnauthorizedError('Invalid email or password.');
  }

  if (!user.is_active || user.employee_status === 'terminated') {
    throw new UnauthorizedError('Your account has been deactivated. Please contact HR.');
  }

  const passwordMatches = await comparePassword(password, user.password_hash);
  if (!passwordMatches) {
    throw new UnauthorizedError('Invalid email or password.');
  }

  db.prepare("UPDATE users SET last_login_at = datetime('now'), updated_at = datetime('now') WHERE id = ?").run(
    user.id
  );

  const expiresIn = rememberMe ? '7d' : config.jwtExpiresIn;
  const maxAgeMs = parseDurationMs(expiresIn);

  const token = signAccessToken(
    {
      userId: user.id,
      role: user.role,
      employeeId: user.employee_id,
      email: user.email,
    },
    expiresIn
  );

  return {
    token,
    maxAgeMs,
    user: {
      id: user.id,
      email: user.email,
      role: user.role,
      employeeId: user.employee_id || null,
      employeeCode: user.employee_code || null,
      fullName: user.first_name ? `${user.first_name} ${user.last_name}` : user.email,
      firstName: user.first_name || '',
      lastName: user.last_name || '',
      designation: user.designation || (user.role === 'admin' ? 'HR Administrator' : ''),
      departmentId: user.department_id || null,
      departmentName: user.department_name || null,
    },
  };
}

function getProfileByUserId(userId) {
  const db = getDb();
  const row = db
    .prepare(
      `SELECT u.id, u.email, u.role, u.is_active, u.last_login_at, u.created_at,
              e.id AS employee_id, e.employee_code, e.first_name, e.last_name,
              e.phone, e.designation, e.employment_type, e.join_date, e.date_of_birth,
              e.address, e.base_salary, e.status AS employee_status,
              e.department_id, d.name AS department_name,
              e.manager_id,
              m.first_name || ' ' || m.last_name AS manager_name,
              e.leave_balance_casual, e.leave_balance_sick, e.leave_balance_earned
       FROM users u
       LEFT JOIN employees e ON e.user_id = u.id
       LEFT JOIN departments d ON d.id = e.department_id
       LEFT JOIN employees m ON m.id = e.manager_id
       WHERE u.id = ?`
    )
    .get(userId);

  if (!row) throw new NotFoundError('User profile not found.');

  return {
    id: row.id,
    email: row.email,
    role: row.role,
    isActive: Boolean(row.is_active),
    lastLoginAt: row.last_login_at,
    employeeId: row.employee_id,
    employeeCode: row.employee_code,
    firstName: row.first_name || '',
    lastName: row.last_name || '',
    fullName: row.first_name ? `${row.first_name} ${row.last_name}` : row.email,
    phone: row.phone || '',
    designation: row.designation || '',
    employmentType: row.employment_type || '',
    joinDate: row.join_date || '',
    dateOfBirth: row.date_of_birth || '',
    address: row.address || '',
    baseSalary: row.base_salary ?? 0,
    status: row.employee_status || (row.is_active ? 'active' : 'inactive'),
    departmentId: row.department_id,
    departmentName: row.department_name || '',
    managerId: row.manager_id,
    managerName: row.manager_name || '',
    leaveBalance: {
      casual: row.leave_balance_casual ?? 0,
      sick: row.leave_balance_sick ?? 0,
      earned: row.leave_balance_earned ?? 0,
      total: (row.leave_balance_casual ?? 0) + (row.leave_balance_sick ?? 0) + (row.leave_balance_earned ?? 0),
    },
  };
}

function createPasswordResetToken(email) {
  const db = getDb();
  const user = db.prepare('SELECT id, email, is_active FROM users WHERE email = ?').get(String(email).trim().toLowerCase());
  if (!user || !user.is_active) {
    // Do not leak whether an email exists
    return { issued: false, resetToken: null };
  }

  const rawToken = crypto.randomBytes(24).toString('hex');
  const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
  const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();

  db.prepare(
    "UPDATE users SET reset_token_hash = ?, reset_token_expires_at = ?, updated_at = datetime('now') WHERE id = ?"
  ).run(tokenHash, expiresAt, user.id);

  return {
    issued: true,
    userId: user.id,
    email: user.email,
    resetToken: rawToken,
    expiresAt,
  };
}

async function resetPasswordWithToken(token, newPassword) {
  const db = getDb();
  const tokenHash = crypto.createHash('sha256').update(String(token).trim()).digest('hex');
  const user = db
    .prepare('SELECT id, email, reset_token_expires_at FROM users WHERE reset_token_hash = ?')
    .get(tokenHash);

  if (!user || !user.reset_token_expires_at || new Date(user.reset_token_expires_at) < new Date()) {
    throw new ValidationError('Reset token is invalid or has expired.');
  }

  const passwordHash = await hashPassword(newPassword);
  db.prepare(
    "UPDATE users SET password_hash = ?, reset_token_hash = NULL, reset_token_expires_at = NULL, updated_at = datetime('now') WHERE id = ?"
  ).run(passwordHash, user.id);

  return { userId: user.id, email: user.email };
}

async function changeUserPassword(userId, currentPassword, newPassword) {
  const db = getDb();
  const user = db.prepare('SELECT id, email, password_hash FROM users WHERE id = ?').get(userId);
  if (!user) throw new NotFoundError('User not found.');

  const ok = await comparePassword(currentPassword, user.password_hash);
  if (!ok) {
    throw new ValidationError('Current password is incorrect.');
  }

  const passwordHash = await hashPassword(newPassword);
  db.prepare("UPDATE users SET password_hash = ?, updated_at = datetime('now') WHERE id = ?").run(
    passwordHash,
    userId
  );

  return { userId: user.id, email: user.email };
}

module.exports = {
  authenticateUser,
  getProfileByUserId,
  createPasswordResetToken,
  resetPasswordWithToken,
  changeUserPassword,
};
