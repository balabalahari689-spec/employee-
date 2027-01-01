const { getDb } = require('../config/sqlite');
const { NotFoundError, ConflictError } = require('../utils/errors');

function mapDepartment(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    code: row.code,
    description: row.description || '',
    headEmployeeId: row.head_employee_id || null,
    headName: row.head_name || null,
    budget: Number(row.budget || 0),
    employeeCount: Number(row.employee_count || 0),
    activeEmployeeCount: Number(row.active_employee_count || 0),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function listDepartments() {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT d.*,
              h.first_name || ' ' || h.last_name AS head_name,
              COUNT(e.id) AS employee_count,
              SUM(CASE WHEN e.status = 'active' THEN 1 ELSE 0 END) AS active_employee_count
       FROM departments d
       LEFT JOIN employees h ON h.id = d.head_employee_id
       LEFT JOIN employees e ON e.department_id = d.id
       GROUP BY d.id
       ORDER BY d.name ASC`
    )
    .all();
  return rows.map(mapDepartment);
}

function getDepartmentById(id) {
  const db = getDb();
  const row = db
    .prepare(
      `SELECT d.*,
              h.first_name || ' ' || h.last_name AS head_name,
              COUNT(e.id) AS employee_count,
              SUM(CASE WHEN e.status = 'active' THEN 1 ELSE 0 END) AS active_employee_count
       FROM departments d
       LEFT JOIN employees h ON h.id = d.head_employee_id
       LEFT JOIN employees e ON e.department_id = d.id
       WHERE d.id = ?
       GROUP BY d.id`
    )
    .get(Number(id));
  if (!row) throw new NotFoundError('Department not found.');
  return mapDepartment(row);
}

function createDepartment({ name, code, description = '', budget = 0, headEmployeeId = null }) {
  const db = getDb();
  const existing = db
    .prepare('SELECT id FROM departments WHERE LOWER(name) = LOWER(?) OR LOWER(code) = LOWER(?)')
    .get(name.trim(), code.trim());
  if (existing) {
    throw new ConflictError('A department with this name or code already exists.');
  }

  const info = db
    .prepare(
      `INSERT INTO departments (name, code, description, budget, head_employee_id)
       VALUES (?, ?, ?, ?, ?)`
    )
    .run(name.trim(), code.trim().toUpperCase(), description.trim(), Number(budget) || 0, headEmployeeId || null);

  return getDepartmentById(info.lastInsertRowid);
}

function updateDepartment(id, data) {
  const db = getDb();
  const current = getDepartmentById(id);

  const name = data.name !== undefined ? data.name.trim() : current.name;
  const code = data.code !== undefined ? data.code.trim().toUpperCase() : current.code;
  const description = data.description !== undefined ? data.description.trim() : current.description;
  const budget = data.budget !== undefined ? Number(data.budget) : current.budget;
  const headEmployeeId =
    data.headEmployeeId !== undefined ? (data.headEmployeeId ? Number(data.headEmployeeId) : null) : current.headEmployeeId;

  db.prepare(
    `UPDATE departments
     SET name = ?, code = ?, description = ?, budget = ?, head_employee_id = ?, updated_at = datetime('now')
     WHERE id = ?`
  ).run(name, code, description, budget, headEmployeeId, Number(id));

  return getDepartmentById(id);
}

function deleteDepartment(id) {
  const db = getDb();
  const dept = getDepartmentById(id);
  db.prepare('DELETE FROM departments WHERE id = ?').run(Number(id));
  return dept;
}

module.exports = {
  listDepartments,
  getDepartmentById,
  createDepartment,
  updateDepartment,
  deleteDepartment,
};
