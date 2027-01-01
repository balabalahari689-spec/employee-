const { listEmployees } = require('./employeeService');
const { getMonthlyAttendanceReport, listAttendance } = require('./attendanceService');
const { listLeaves } = require('./leaveService');
const { listPayroll } = require('./payrollService');
const { listReviews } = require('./performanceService');
const { currentMonthISO } = require('../utils/dates');

function getEmployeesReport(filters = {}) {
  return listEmployees(filters);
}

function getAttendanceReport(filters = {}) {
  const month = filters.month || currentMonthISO();
  return {
    summary: getMonthlyAttendanceReport(month, filters.restrictToIds).summary,
    records: listAttendance({ month, employeeId: filters.employeeId, restrictToIds: filters.restrictToIds }),
    month,
  };
}

function getLeaveReport(filters = {}) {
  return listLeaves(filters);
}

function getPayrollReport(filters = {}) {
  return listPayroll(filters);
}

async function getPerformanceReport(filters = {}) {
  return listReviews(filters);
}

module.exports = {
  getEmployeesReport,
  getAttendanceReport,
  getLeaveReport,
  getPayrollReport,
  getPerformanceReport,
};
