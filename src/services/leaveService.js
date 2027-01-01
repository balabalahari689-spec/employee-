const { getDb } = require('../config/sqlite');
const { NotFoundError, ValidationError, ConflictError } = require('../utils/errors');
const { daysBetweenInclusive, isValidDateString } = require('../utils/dates');
const { ensureEmployeeExists } = require('./employeeService');

const BALANCE_COL_MAP = {
  casual: 'leave_balance_casual',
  sick: 'leave_balance_sick',
  earned: 'leave_balance_earned',
};

function mapLeave(row) {
  if (!row) return null;
  return {
    id: row.id,
    employeeId: row.employee_id,
    employeeCode: row.employee_code,
    employeeName: `${row.first_name} ${row.last_name}`,
    departmentName: row.department_name || 'Unassigned',
    leaveType: row.leave_type,
    startDate: row.start_date,
    endDate: row.end_date,
    days: Number(row.days),
    reason: row.reason,
    status: row.status,
    reviewedByUserId: row.reviewed_by_user_id,
    reviewerEmail: row.reviewer_email || null,
    reviewRemarks: row.review_remarks || '',
    reviewedAt: row.reviewed_at || null,
    createdAt: row.created_at,
  };
}

function getLeaveById(id) {
  const db = getDb();
  const row = db
    .prepare(
      `SELECT l.*, e.employee_code, e.first_name, e.last_name, d.name AS department_name,
              u.email AS reviewer_email
       FROM leave_requests l
       INNER JOIN employees e ON e.id = l.employee_id
       LEFT JOIN departments d ON d.id = e.department_id
       LEFT JOIN users u ON u.id = l.reviewed_by_user_id
       WHERE l.id = ?`
    )
    .get(Number(id));
  if (!row) throw new NotFoundError('Leave request not found.');
  return mapLeave(row);
}

function applyLeave({ employeeId, leaveType, startDate, endDate, reason }) {
  const db = getDb();
  const employee = ensureEmployeeExists(employeeId);

  if (!isValidDateString(startDate) || !isValidDateString(endDate)) {
    throw new ValidationError('Invalid start or end date.');
  }
  if (endDate < startDate) {
    throw new ValidationError('End date cannot be earlier than start date.');
  }

  const days = daysBetweenInclusive(startDate, endDate);
  if (days <= 0 || days > 90) {
    throw new ValidationError('Leave duration must be between 1 and 90 days.');
  }

  // Check overlapping pending/approved leave
  const overlap = db
    .prepare(
      `SELECT id FROM leave_requests
       WHERE employee_id = ? AND status IN ('pending', 'approved')
         AND NOT (end_date < ? OR start_date > ?)`
    )
    .get(Number(employeeId), startDate, endDate);
  if (overlap) {
    throw new ConflictError('You already have a pending or approved leave overlapping these dates.');
  }

  // Check leave balance for tracked leave types
  if (BALANCE_COL_MAP[leaveType]) {
    const remaining = employee.leaveBalance[leaveType];
    if (days > remaining) {
      throw new ValidationError(`Insufficient ${leaveType} leave balance. Available: ${remaining} day(s).`);
    }
  }

  const info = db
    .prepare(
      `INSERT INTO leave_requests (employee_id, leave_type, start_date, end_date, days, reason, status)
       VALUES (?, ?, ?, ?, ?, ?, 'pending')`
    )
    .run(Number(employeeId), leaveType, startDate, endDate, days, reason.trim());

  return getLeaveById(info.lastInsertRowid);
}

function reviewLeave(id, { status, reviewRemarks = '', reviewerUserId }) {
  const db = getDb();
  const leave = getLeaveById(id);

  if (leave.status !== 'pending') {
    throw new ValidationError(`Only pending leave requests can be reviewed (current status: ${leave.status}).`);
  }

  const tx = db.transaction(() => {
    db.prepare(
      `UPDATE leave_requests
       SET status = ?, review_remarks = ?, reviewed_by_user_id = ?, reviewed_at = datetime('now'), updated_at = datetime('now')
       WHERE id = ?`
    ).run(status, reviewRemarks.trim(), reviewerUserId, Number(id));

    if (status === 'approved' && BALANCE_COL_MAP[leave.leaveType]) {
      const col = BALANCE_COL_MAP[leave.leaveType];
      const emp = db.prepare(`SELECT ${col} AS bal FROM employees WHERE id = ?`).get(leave.employeeId);
      const nextBal = Math.max(0, Number(emp?.bal || 0) - leave.days);
      db.prepare(`UPDATE employees SET ${col} = ?, updated_at = datetime('now') WHERE id = ?`).run(
        nextBal,
        leave.employeeId
      );
    }
  });

  tx();
  return getLeaveById(id);
}

function cancelLeave(id, employeeId) {
  const db = getDb();
  const leave = getLeaveById(id);
  if (leave.employeeId !== Number(employeeId)) {
    throw new ValidationError('You can only cancel your own leave requests.');
  }
  if (leave.status !== 'pending') {
    throw new ValidationError('Only pending leave requests can be cancelled.');
  }
  db.prepare("UPDATE leave_requests SET status = 'cancelled', updated_at = datetime('now') WHERE id = ?").run(
    Number(id)
  );
  return getLeaveById(id);
}

function listLeaves({ employeeId, status, leaveType, restrictToIds = null } = {}) {
  const db = getDb();
  const conditions = [];
  const params = [];

  if (employeeId) {
    conditions.push('l.employee_id = ?');
    params.push(Number(employeeId));
  }
  if (status) {
    conditions.push('l.status = ?');
    params.push(status);
  }
  if (leaveType) {
    conditions.push('l.leave_type = ?');
    params.push(leaveType);
  }
  if (Array.isArray(restrictToIds)) {
    if (restrictToIds.length === 0) return [];
    conditions.push(`l.employee_id IN (${restrictToIds.map(() => '?').join(',')})`);
    params.push(...restrictToIds);
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const rows = db
    .prepare(
      `SELECT l.*, e.employee_code, e.first_name, e.last_name, d.name AS department_name,
              u.email AS reviewer_email
       FROM leave_requests l
       INNER JOIN employees e ON e.id = l.employee_id
       LEFT JOIN departments d ON d.id = e.department_id
       LEFT JOIN users u ON u.id = l.reviewed_by_user_id
       ${where}
       ORDER BY l.created_at DESC, l.id DESC`
    )
    .all(...params);

  return rows.map(mapLeave);
}

module.exports = {
  getLeaveById,
  applyLeave,
  reviewLeave,
  cancelLeave,
  listLeaves,
};
