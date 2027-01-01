const attendanceService = require('../services/attendanceService');
const { canManageEmployee, canAccessEmployee, getManagedEmployeeIds } = require('../middleware/rbac');
const { ForbiddenError, ValidationError } = require('../utils/errors');
const { ROLES } = require('../config/constants');
const { logActivity } = require('../services/activityLogService');

const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

const list = asyncHandler(async (req, res) => {
  const { employeeId, month, date, status } = req.query;
  let restrictToIds = null;

  if (employeeId) {
    if (!canAccessEmployee(req.user, employeeId)) {
      throw new ForbiddenError('You cannot view attendance for this employee.');
    }
  } else if (req.user.role === ROLES.MANAGER) {
    const teamIds = req.user.employeeId ? getManagedEmployeeIds(req.user.employeeId) : [];
    restrictToIds = req.user.employeeId ? [req.user.employeeId, ...teamIds] : [];
  } else if (req.user.role === ROLES.EMPLOYEE) {
    restrictToIds = req.user.employeeId ? [req.user.employeeId] : [];
  }

  const records = attendanceService.listAttendance({ employeeId, month, date, status, restrictToIds });
  res.json({ success: true, count: records.length, data: records });
});

const mark = asyncHandler(async (req, res) => {
  const targetEmployeeId = Number(req.body.employeeId || req.user.employeeId);
  if (!targetEmployeeId) throw new ValidationError('Employee ID is required.');

  if (req.user.role === ROLES.EMPLOYEE || !canManageEmployee(req.user, targetEmployeeId)) {
    throw new ForbiddenError('You do not have permission to mark attendance for this employee.');
  }

  const record = attendanceService.markAttendance({
    employeeId: targetEmployeeId,
    date: req.body.date,
    status: req.body.status,
    checkIn: req.body.checkIn,
    checkOut: req.body.checkOut,
    notes: req.body.notes,
    markedByUserId: req.user.id,
  });

  await logActivity({
    req,
    action: 'ATTENDANCE_MARK',
    entityType: 'attendance',
    entityId: record.id,
    details: { employeeId: record.employeeId, date: record.date, status: record.status },
  });

  res.status(201).json({ success: true, message: 'Attendance marked successfully.', data: record });
});

const checkIn = asyncHandler(async (req, res) => {
  if (!req.user.employeeId) throw new ValidationError('No employee profile linked to your account.');
  const record = attendanceService.checkInEmployee(req.user.employeeId, req.user.id);
  await logActivity({
    req,
    action: 'ATTENDANCE_CHECK_IN',
    entityType: 'attendance',
    entityId: record.id,
    details: { date: record.date, checkIn: record.checkIn },
  });
  res.status(201).json({ success: true, message: `Checked in at ${record.checkIn}.`, data: record });
});

const checkOut = asyncHandler(async (req, res) => {
  if (!req.user.employeeId) throw new ValidationError('No employee profile linked to your account.');
  const record = attendanceService.checkOutEmployee(req.user.employeeId);
  await logActivity({
    req,
    action: 'ATTENDANCE_CHECK_OUT',
    entityType: 'attendance',
    entityId: record.id,
    details: { date: record.date, checkOut: record.checkOut, workHours: record.workHours },
  });
  res.json({ success: true, message: `Checked out at ${record.checkOut} (${record.workHours} hrs).`, data: record });
});

const update = asyncHandler(async (req, res) => {
  const existing = attendanceService.getAttendanceById(req.params.id);
  if (!canManageEmployee(req.user, existing.employeeId)) {
    throw new ForbiddenError('You do not have permission to update this attendance record.');
  }
  const updated = attendanceService.updateAttendance(req.params.id, req.body);
  await logActivity({
    req,
    action: 'ATTENDANCE_UPDATE',
    entityType: 'attendance',
    entityId: updated.id,
    details: { status: updated.status, date: updated.date },
  });
  res.json({ success: true, message: 'Attendance updated successfully.', data: updated });
});

const monthlyReport = asyncHandler(async (req, res) => {
  let restrictToIds = null;
  if (req.user.role === ROLES.MANAGER) {
    restrictToIds = req.user.employeeId ? getManagedEmployeeIds(req.user.employeeId) : [];
  } else if (req.user.role === ROLES.EMPLOYEE) {
    restrictToIds = req.user.employeeId ? [req.user.employeeId] : [];
  }
  const report = attendanceService.getMonthlyAttendanceReport(req.query.month, restrictToIds);
  res.json({ success: true, data: report });
});

module.exports = {
  list,
  mark,
  checkIn,
  checkOut,
  update,
  monthlyReport,
};
