const { getDb } = require('../config/sqlite');
const { ConflictError, NotFoundError, ValidationError } = require('../utils/errors');
const { todayISO, currentMonthISO, currentTimeHHMM, calculateWorkHours } = require('../utils/dates');
const { ensureEmployeeExists } = require('./employeeService');

function mapAttendance(row) {
  if (!row) return null;
  return {
    id: row.id,
    employeeId: row.employee_id,
    employeeCode: row.employee_code,
    employeeName: `${row.first_name} ${row.last_name}`,
    departmentName: row.department_name || 'Unassigned',
    date: row.date,
    status: row.status,
    checkIn: row.check_in || '',
    checkOut: row.check_out || '',
    workHours: Number(row.work_hours || 0),
    notes: row.notes || '',
    markedByUserId: row.marked_by_user_id,
    createdAt: row.created_at,
  };
}

function markAttendance({ employeeId, date = todayISO(), status, checkIn = null, checkOut = null, notes = '', markedByUserId }) {
  const db = getDb();
  ensureEmployeeExists(employeeId);

  const existing = db
    .prepare('SELECT id FROM attendance WHERE employee_id = ? AND date = ?')
    .get(Number(employeeId), date);
  if (existing) {
    throw new ConflictError(`Attendance for employee #${employeeId} on ${date} is already recorded.`);
  }

  const effectiveCheckIn = status === 'absent' || status === 'on_leave' ? null : checkIn || null;
  const effectiveCheckOut = status === 'absent' || status === 'on_leave' ? null : checkOut || null;
  const workHours = calculateWorkHours(effectiveCheckIn, effectiveCheckOut);

  const info = db
    .prepare(
      `INSERT INTO attendance (employee_id, date, status, check_in, check_out, work_hours, notes, marked_by_user_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(Number(employeeId), date, status, effectiveCheckIn, effectiveCheckOut, workHours, notes.trim(), markedByUserId || null);

  return getAttendanceById(info.lastInsertRowid);
}

function checkInEmployee(employeeId, userId) {
  const db = getDb();
  ensureEmployeeExists(employeeId);
  const date = todayISO();
  const existing = db
    .prepare('SELECT id, check_in FROM attendance WHERE employee_id = ? AND date = ?')
    .get(Number(employeeId), date);

  if (existing) {
    throw new ConflictError(`Already checked in for today (${date}).`);
  }

  const now = currentTimeHHMM();
  const status = now > '09:30' ? 'late' : 'present';

  const info = db
    .prepare(
      `INSERT INTO attendance (employee_id, date, status, check_in, work_hours, notes, marked_by_user_id)
       VALUES (?, ?, ?, ?, 0, 'Self check-in', ?)`
    )
    .run(Number(employeeId), date, status, now, userId);

  return getAttendanceById(info.lastInsertRowid);
}

function checkOutEmployee(employeeId) {
  const db = getDb();
  ensureEmployeeExists(employeeId);
  const date = todayISO();
  const existing = db
    .prepare('SELECT * FROM attendance WHERE employee_id = ? AND date = ?')
    .get(Number(employeeId), date);

  if (!existing) {
    throw new NotFoundError(`No check-in record found for today (${date}). Please check in first.`);
  }
  if (existing.check_out) {
    throw new ConflictError(`Already checked out for today (${date}).`);
  }
  if (!existing.check_in) {
    throw new ValidationError('Cannot check out without a check-in time.');
  }

  const now = currentTimeHHMM();
  const workHours = calculateWorkHours(existing.check_in, now);

  db.prepare(
    "UPDATE attendance SET check_out = ?, work_hours = ?, updated_at = datetime('now') WHERE id = ?"
  ).run(now, workHours, existing.id);

  return getAttendanceById(existing.id);
}

function getAttendanceById(id) {
  const db = getDb();
  const row = db
    .prepare(
      `SELECT a.*, e.employee_code, e.first_name, e.last_name, d.name AS department_name
       FROM attendance a
       INNER JOIN employees e ON e.id = a.employee_id
       LEFT JOIN departments d ON d.id = e.department_id
       WHERE a.id = ?`
    )
    .get(Number(id));
  if (!row) throw new NotFoundError('Attendance record not found.');
  return mapAttendance(row);
}

function updateAttendance(id, { status, checkIn, checkOut, notes }) {
  const db = getDb();
  const current = getAttendanceById(id);

  const nextStatus = status !== undefined ? status : current.status;
  const nextCheckIn =
    nextStatus === 'absent' || nextStatus === 'on_leave'
      ? null
      : checkIn !== undefined
        ? checkIn || null
        : current.checkIn || null;
  const nextCheckOut =
    nextStatus === 'absent' || nextStatus === 'on_leave'
      ? null
      : checkOut !== undefined
        ? checkOut || null
        : current.checkOut || null;
  const workHours = calculateWorkHours(nextCheckIn, nextCheckOut);

  db.prepare(
    `UPDATE attendance
     SET status = ?, check_in = ?, check_out = ?, work_hours = ?, notes = ?, updated_at = datetime('now')
     WHERE id = ?`
  ).run(
    nextStatus,
    nextCheckIn,
    nextCheckOut,
    workHours,
    notes !== undefined ? notes.trim() : current.notes,
    Number(id)
  );

  return getAttendanceById(id);
}

function listAttendance({ employeeId, month, date, status, restrictToIds = null, limit = 500 } = {}) {
  const db = getDb();
  const conditions = [];
  const params = [];

  if (employeeId) {
    conditions.push('a.employee_id = ?');
    params.push(Number(employeeId));
  }
  if (date) {
    conditions.push('a.date = ?');
    params.push(date);
  } else if (month) {
    conditions.push('a.date LIKE ?');
    params.push(`${month}%`);
  }
  if (status) {
    conditions.push('a.status = ?');
    params.push(status);
  }
  if (Array.isArray(restrictToIds)) {
    if (restrictToIds.length === 0) return [];
    conditions.push(`a.employee_id IN (${restrictToIds.map(() => '?').join(',')})`);
    params.push(...restrictToIds);
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const rows = db
    .prepare(
      `SELECT a.*, e.employee_code, e.first_name, e.last_name, d.name AS department_name
       FROM attendance a
       INNER JOIN employees e ON e.id = a.employee_id
       LEFT JOIN departments d ON d.id = e.department_id
       ${where}
       ORDER BY a.date DESC, a.id DESC
       LIMIT ?`
    )
    .all(...params, Math.min(2000, Math.max(1, Number(limit) || 500)));

  return rows.map(mapAttendance);
}

function getMonthlyAttendanceReport(month = currentMonthISO(), restrictToIds = null) {
  const db = getDb();
  const conditions = ["e.status != 'terminated'"];
  const params = [`${month}%`];

  if (Array.isArray(restrictToIds)) {
    if (restrictToIds.length === 0) return { month, summary: [] };
    conditions.push(`e.id IN (${restrictToIds.map(() => '?').join(',')})`);
    params.push(...restrictToIds);
  }

  const rows = db
    .prepare(
      `SELECT e.id AS employee_id, e.employee_code, e.first_name, e.last_name,
              d.name AS department_name,
              SUM(CASE WHEN a.status = 'present' THEN 1 ELSE 0 END) AS present_days,
              SUM(CASE WHEN a.status = 'late' THEN 1 ELSE 0 END) AS late_days,
              SUM(CASE WHEN a.status = 'half_day' THEN 1 ELSE 0 END) AS half_days,
              SUM(CASE WHEN a.status = 'absent' THEN 1 ELSE 0 END) AS absent_days,
              SUM(CASE WHEN a.status = 'on_leave' THEN 1 ELSE 0 END) AS leave_days,
              COUNT(a.id) AS total_recorded,
              ROUND(COALESCE(SUM(a.work_hours), 0), 2) AS total_hours
       FROM employees e
       LEFT JOIN departments d ON d.id = e.department_id
       LEFT JOIN attendance a ON a.employee_id = e.id AND a.date LIKE ?
       WHERE ${conditions.join(' AND ')}
       GROUP BY e.id
       ORDER BY e.first_name ASC`
    )
    .all(...params);

  const summary = rows.map((r) => {
    const attendedWeight = Number(r.present_days) + Number(r.late_days) * 0.9 + Number(r.half_days) * 0.5;
    const total = Number(r.total_recorded);
    const rate = total > 0 ? Math.min(100, Math.round((attendedWeight / total) * 10000) / 100) : 0;
    return {
      employeeId: r.employee_id,
      employeeCode: r.employee_code,
      employeeName: `${r.first_name} ${r.last_name}`,
      departmentName: r.department_name || 'Unassigned',
      presentDays: Number(r.present_days),
      lateDays: Number(r.late_days),
      halfDays: Number(r.half_days),
      absentDays: Number(r.absent_days),
      leaveDays: Number(r.leave_days),
      totalRecorded: total,
      totalHours: Number(r.total_hours),
      attendanceRate: rate,
    };
  });

  return { month, summary };
}

function getEmployeeAttendanceRate(employeeId, month = null) {
  const db = getDb();
  const params = [Number(employeeId)];
  let filter = '';
  if (month) {
    filter = 'AND date LIKE ?';
    params.push(`${month}%`);
  }
  const row = db
    .prepare(
      `SELECT
          SUM(CASE WHEN status = 'present' THEN 1 ELSE 0 END) AS present_days,
          SUM(CASE WHEN status = 'late' THEN 1 ELSE 0 END) AS late_days,
          SUM(CASE WHEN status = 'half_day' THEN 1 ELSE 0 END) AS half_days,
          SUM(CASE WHEN status = 'absent' THEN 1 ELSE 0 END) AS absent_days,
          SUM(CASE WHEN status = 'on_leave' THEN 1 ELSE 0 END) AS leave_days,
          COUNT(id) AS total_days
       FROM attendance
       WHERE employee_id = ? ${filter}`
    )
    .get(...params);

  const total = Number(row?.total_days || 0);
  const workingDays = total - Number(row?.leave_days || 0);
  if (workingDays <= 0) {
    return { presentDays: 0, totalDays: 0, rate: 0 };
  }
  const attendedWeight =
    Number(row.present_days || 0) + Number(row.late_days || 0) * 0.9 + Number(row.half_days || 0) * 0.5;
  const rate = Math.min(100, Math.round((attendedWeight / workingDays) * 10000) / 100);
  return {
    presentDays: Number(row.present_days || 0) + Number(row.late_days || 0),
    totalDays: workingDays,
    rate,
  };
}

module.exports = {
  markAttendance,
  checkInEmployee,
  checkOutEmployee,
  getAttendanceById,
  updateAttendance,
  listAttendance,
  getMonthlyAttendanceReport,
  getEmployeeAttendanceRate,
};
