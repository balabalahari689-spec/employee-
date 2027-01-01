const { getDb } = require('../config/sqlite');
const { hashPassword } = require('../utils/password');
const { NotFoundError, ConflictError, ValidationError } = require('../utils/errors');
const { ROLES } = require('../config/constants');

function mapEmployee(row) {
  if (!row) return null;
  return {
    id: row.id,
    userId: row.user_id,
    employeeCode: row.employee_code,
    firstName: row.first_name,
    lastName: row.last_name,
    fullName: `${row.first_name} ${row.last_name}`,
    email: row.email,
    phone: row.phone || '',
    role: row.role,
    isActiveUser: Boolean(row.is_active),
    departmentId: row.department_id,
    departmentName: row.department_name || 'Unassigned',
    departmentCode: row.department_code || '',
    managerId: row.manager_id,
    managerName: row.manager_name || null,
    designation: row.designation,
    employmentType: row.employment_type,
    joinDate: row.join_date,
    dateOfBirth: row.date_of_birth || '',
    address: row.address || '',
    baseSalary: Number(row.base_salary || 0),
    status: row.status,
    leaveBalance: {
      casual: Number(row.leave_balance_casual ?? 0),
      sick: Number(row.leave_balance_sick ?? 0),
      earned: Number(row.leave_balance_earned ?? 0),
      total:
        Number(row.leave_balance_casual ?? 0) +
        Number(row.leave_balance_sick ?? 0) +
        Number(row.leave_balance_earned ?? 0),
    },
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

const BASE_SELECT = `
  SELECT e.*,
         u.role, u.is_active,
         d.name AS department_name, d.code AS department_code,
         m.first_name || ' ' || m.last_name AS manager_name
  FROM employees e
  INNER JOIN users u ON u.id = e.user_id
  LEFT JOIN departments d ON d.id = e.department_id
  LEFT JOIN employees m ON m.id = e.manager_id
`;

function generateEmployeeCode(db) {
  const row = db.prepare('SELECT MAX(id) AS max_id FROM employees').get();
  const nextNum = (row?.max_id || 0) + 1;
  return `EMP-${String(nextNum).padStart(4, '0')}`;
}

function getEmployeeById(id) {
  const db = getDb();
  const row = db.prepare(`${BASE_SELECT} WHERE e.id = ?`).get(Number(id));
  if (!row) throw new NotFoundError(`Employee #${id} not found.`);
  return mapEmployee(row);
}

function ensureEmployeeExists(id) {
  return getEmployeeById(id);
}

function listEmployees({ search = '', departmentId, status, role, managerId, restrictToIds = null } = {}) {
  const db = getDb();
  const conditions = [];
  const params = [];

  if (search && search.trim()) {
    const q = `%${search.trim()}%`;
    conditions.push(
      '(e.first_name LIKE ? OR e.last_name LIKE ? OR (e.first_name || \' \' || e.last_name) LIKE ? OR e.email LIKE ? OR e.employee_code LIKE ? OR e.designation LIKE ?)'
    );
    params.push(q, q, q, q, q, q);
  }
  if (departmentId) {
    conditions.push('e.department_id = ?');
    params.push(Number(departmentId));
  }
  if (status) {
    conditions.push('e.status = ?');
    params.push(status);
  }
  if (role) {
    conditions.push('u.role = ?');
    params.push(role);
  }
  if (managerId) {
    conditions.push('e.manager_id = ?');
    params.push(Number(managerId));
  }
  if (Array.isArray(restrictToIds)) {
    if (restrictToIds.length === 0) return [];
    const placeholders = restrictToIds.map(() => '?').join(',');
    conditions.push(`e.id IN (${placeholders})`);
    params.push(...restrictToIds);
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const rows = db.prepare(`${BASE_SELECT} ${where} ORDER BY e.id DESC`).all(...params);
  return rows.map(mapEmployee);
}

function listManagers() {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT e.id, e.first_name, e.last_name, e.designation, e.email, d.name AS department_name, u.role
       FROM employees e
       INNER JOIN users u ON u.id = e.user_id
       LEFT JOIN departments d ON d.id = e.department_id
       WHERE u.role IN ('admin', 'manager') AND e.status = 'active'
       ORDER BY e.first_name ASC`
    )
    .all();
  return rows.map((r) => ({
    id: r.id,
    fullName: `${r.first_name} ${r.last_name}`,
    designation: r.designation,
    email: r.email,
    departmentName: r.department_name || '',
    role: r.role,
  }));
}

/**
 * Creates linked SQLite user account + employee profile atomically inside a transaction.
 */
async function createEmployeeWithUser(payload) {
  const db = getDb();
  const email = String(payload.email).trim().toLowerCase();

  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  if (existing) {
    throw new ConflictError('An account with this email address already exists.');
  }

  if (payload.departmentId) {
    const dept = db.prepare('SELECT id FROM departments WHERE id = ?').get(Number(payload.departmentId));
    if (!dept) throw new ValidationError('Selected department does not exist.');
  }

  if (payload.managerId) {
    const mgr = db.prepare('SELECT id FROM employees WHERE id = ?').get(Number(payload.managerId));
    if (!mgr) throw new ValidationError('Selected manager does not exist.');
  }

  const passwordHash = await hashPassword(payload.password);
  const role = payload.role || ROLES.EMPLOYEE;

  const tx = db.transaction(() => {
    const userInfo = db
      .prepare('INSERT INTO users (email, password_hash, role, is_active) VALUES (?, ?, ?, 1)')
      .run(email, passwordHash, role);

    const employeeCode = payload.employeeCode?.trim() || generateEmployeeCode(db);

    const empInfo = db
      .prepare(
        `INSERT INTO employees (
          user_id, employee_code, first_name, last_name, email, phone,
          department_id, manager_id, designation, employment_type, join_date,
          date_of_birth, address, base_salary, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active')`
      )
      .run(
        userInfo.lastInsertRowid,
        employeeCode,
        payload.firstName.trim(),
        payload.lastName.trim(),
        email,
        (payload.phone || '').trim(),
        payload.departmentId ? Number(payload.departmentId) : null,
        payload.managerId ? Number(payload.managerId) : null,
        payload.designation.trim(),
        payload.employmentType || 'full_time',
        payload.joinDate,
        payload.dateOfBirth || null,
        (payload.address || '').trim(),
        Number(payload.baseSalary) || 0
      );

    return Number(empInfo.lastInsertRowid);
  });

  const newEmployeeId = tx();
  return getEmployeeById(newEmployeeId);
}

function updateEmployee(id, payload) {
  const db = getDb();
  const current = getEmployeeById(id);

  const tx = db.transaction(() => {
    const nextEmail = payload.email !== undefined ? String(payload.email).trim().toLowerCase() : current.email;
    const nextRole = payload.role !== undefined ? payload.role : current.role;
    const nextStatus = payload.status !== undefined ? payload.status : current.status;
    const isActive = nextStatus === 'inactive' || nextStatus === 'terminated' ? 0 : 1;

    db.prepare(
      "UPDATE users SET email = ?, role = ?, is_active = ?, updated_at = datetime('now') WHERE id = ?"
    ).run(nextEmail, nextRole, isActive, current.userId);

    const departmentId =
      payload.departmentId !== undefined
        ? payload.departmentId === null || payload.departmentId === ''
          ? null
          : Number(payload.departmentId)
        : current.departmentId;

    const managerId =
      payload.managerId !== undefined
        ? payload.managerId === null || payload.managerId === ''
          ? null
          : Number(payload.managerId)
        : current.managerId;

    if (managerId && managerId === Number(id)) {
      throw new ValidationError('An employee cannot be their own manager.');
    }

    db.prepare(
      `UPDATE employees
       SET first_name = ?, last_name = ?, email = ?, phone = ?,
           department_id = ?, manager_id = ?, designation = ?,
           employment_type = ?, join_date = ?, date_of_birth = ?,
           address = ?, base_salary = ?, status = ?, updated_at = datetime('now')
       WHERE id = ?`
    ).run(
      payload.firstName !== undefined ? payload.firstName.trim() : current.firstName,
      payload.lastName !== undefined ? payload.lastName.trim() : current.lastName,
      nextEmail,
      payload.phone !== undefined ? String(payload.phone).trim() : current.phone,
      departmentId,
      managerId,
      payload.designation !== undefined ? payload.designation.trim() : current.designation,
      payload.employmentType !== undefined ? payload.employmentType : current.employmentType,
      payload.joinDate !== undefined ? payload.joinDate : current.joinDate,
      payload.dateOfBirth !== undefined ? payload.dateOfBirth || null : current.dateOfBirth || null,
      payload.address !== undefined ? String(payload.address).trim() : current.address,
      payload.baseSalary !== undefined ? Number(payload.baseSalary) : current.baseSalary,
      nextStatus,
      Number(id)
    );
  });

  tx();
  return getEmployeeById(id);
}

function deactivateEmployee(id) {
  const db = getDb();
  const current = getEmployeeById(id);

  const tx = db.transaction(() => {
    db.prepare("UPDATE employees SET status = 'inactive', updated_at = datetime('now') WHERE id = ?").run(
      Number(id)
    );
    db.prepare("UPDATE users SET is_active = 0, updated_at = datetime('now') WHERE id = ?").run(current.userId);
  });

  tx();
  return getEmployeeById(id);
}

module.exports = {
  getEmployeeById,
  ensureEmployeeExists,
  listEmployees,
  listManagers,
  createEmployeeWithUser,
  updateEmployee,
  deactivateEmployee,
};
