const reportService = require('../services/reportService');
const { streamCsvResponse } = require('../utils/csvStream');
const { getManagedEmployeeIds } = require('../middleware/rbac');
const { ROLES } = require('../config/constants');
const { logActivity } = require('../services/activityLogService');

const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

function scopeIds(user) {
  if (user.role === ROLES.MANAGER) {
    return user.employeeId ? getManagedEmployeeIds(user.employeeId) : [];
  }
  return null;
}

const employeesReport = asyncHandler(async (req, res) => {
  const rows = reportService.getEmployeesReport({
    departmentId: req.query.departmentId,
    status: req.query.status,
    restrictToIds: scopeIds(req.user),
  });
  if (req.query.format === 'csv') {
    await logActivity({ req, action: 'REPORT_EXPORT_CSV', entityType: 'report', details: { report: 'employees' } });
    return streamCsvResponse(
      res,
      'employees_report.csv',
      [
        { label: 'Employee ID', key: 'id' },
        { label: 'Code', key: 'employeeCode' },
        { label: 'Full Name', key: 'fullName' },
        { label: 'Email', key: 'email' },
        { label: 'Role', key: 'role' },
        { label: 'Department', key: 'departmentName' },
        { label: 'Designation', key: 'designation' },
        { label: 'Status', key: 'status' },
        { label: 'Join Date', key: 'joinDate' },
        { label: 'Base Salary', key: 'baseSalary' },
      ],
      rows
    );
  }
  res.json({ success: true, count: rows.length, data: rows });
});

const attendanceReport = asyncHandler(async (req, res) => {
  const result = reportService.getAttendanceReport({
    month: req.query.month,
    employeeId: req.query.employeeId,
    restrictToIds: scopeIds(req.user),
  });
  if (req.query.format === 'csv') {
    await logActivity({ req, action: 'REPORT_EXPORT_CSV', entityType: 'report', details: { report: 'attendance', month: result.month } });
    return streamCsvResponse(
      res,
      `attendance_report_${result.month}.csv`,
      [
        { label: 'Employee ID', key: 'employeeId' },
        { label: 'Code', key: 'employeeCode' },
        { label: 'Employee Name', key: 'employeeName' },
        { label: 'Department', key: 'departmentName' },
        { label: 'Present Days', key: 'presentDays' },
        { label: 'Late Days', key: 'lateDays' },
        { label: 'Half Days', key: 'halfDays' },
        { label: 'Absent Days', key: 'absentDays' },
        { label: 'On Leave Days', key: 'leaveDays' },
        { label: 'Total Hours', key: 'totalHours' },
        { label: 'Attendance Rate (%)', key: 'attendanceRate' },
      ],
      result.summary
    );
  }
  res.json({ success: true, data: result });
});

const leaveReport = asyncHandler(async (req, res) => {
  const rows = reportService.getLeaveReport({
    status: req.query.status,
    leaveType: req.query.leaveType,
    restrictToIds: scopeIds(req.user),
  });
  if (req.query.format === 'csv') {
    await logActivity({ req, action: 'REPORT_EXPORT_CSV', entityType: 'report', details: { report: 'leave' } });
    return streamCsvResponse(
      res,
      'leave_report.csv',
      [
        { label: 'Request ID', key: 'id' },
        { label: 'Employee Code', key: 'employeeCode' },
        { label: 'Employee Name', key: 'employeeName' },
        { label: 'Department', key: 'departmentName' },
        { label: 'Leave Type', key: 'leaveType' },
        { label: 'Start Date', key: 'startDate' },
        { label: 'End Date', key: 'endDate' },
        { label: 'Days', key: 'days' },
        { label: 'Status', key: 'status' },
        { label: 'Reason', key: 'reason' },
      ],
      rows
    );
  }
  res.json({ success: true, count: rows.length, data: rows });
});

const payrollReport = asyncHandler(async (req, res) => {
  const rows = reportService.getPayrollReport({
    payPeriod: req.query.payPeriod,
    status: req.query.status,
  });
  if (req.query.format === 'csv') {
    await logActivity({ req, action: 'REPORT_EXPORT_CSV', entityType: 'report', details: { report: 'payroll' } });
    return streamCsvResponse(
      res,
      `payroll_report_${req.query.payPeriod || 'all'}.csv`,
      [
        { label: 'Payroll ID', key: 'id' },
        { label: 'Employee Code', key: 'employeeCode' },
        { label: 'Employee Name', key: 'employeeName' },
        { label: 'Department', key: 'departmentName' },
        { label: 'Pay Period', key: 'payPeriod' },
        { label: 'Basic Salary', key: 'basicSalary' },
        { label: 'HRA', key: 'hra' },
        { label: 'Allowances', key: 'allowances' },
        { label: 'Bonus', key: 'bonus' },
        { label: 'Gross Salary', key: 'grossSalary' },
        { label: 'Total Deductions', key: 'totalDeductions' },
        { label: 'Net Salary', key: 'netSalary' },
        { label: 'Status', key: 'status' },
      ],
      rows
    );
  }
  res.json({ success: true, count: rows.length, data: rows });
});

const performanceReport = asyncHandler(async (req, res) => {
  const rows = await reportService.getPerformanceReport({
    period: req.query.period,
    rating: req.query.rating,
    restrictToIds: scopeIds(req.user),
  });
  if (req.query.format === 'csv') {
    await logActivity({ req, action: 'REPORT_EXPORT_CSV', entityType: 'report', details: { report: 'performance' } });
    return streamCsvResponse(
      res,
      `performance_report_${req.query.period || 'all'}.csv`,
      [
        { label: 'Employee ID', key: 'employeeId' },
        { label: 'Employee Name', key: 'employeeName' },
        { label: 'Department', key: 'departmentName' },
        { label: 'Period', key: 'period' },
        { label: 'Goals (35%)', value: (r) => r.scores?.goals ?? 0 },
        { label: 'KPIs (25%)', value: (r) => r.scores?.kpis ?? 0 },
        { label: 'Attendance (15%)', value: (r) => r.scores?.attendance ?? 0 },
        { label: 'Feedback (15%)', value: (r) => r.scores?.feedback ?? 0 },
        { label: 'Learning (10%)', value: (r) => r.scores?.learning ?? 0 },
        { label: 'Final Score', key: 'finalScore' },
        { label: 'Rating', key: 'rating' },
        { label: 'Reviewer', key: 'reviewerName' },
        { label: 'Remarks', key: 'remarks' },
      ],
      rows
    );
  }
  res.json({ success: true, count: rows.length, data: rows });
});

module.exports = {
  employeesReport,
  attendanceReport,
  leaveReport,
  payrollReport,
  performanceReport,
};
