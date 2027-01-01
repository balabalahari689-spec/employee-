const { body, param } = require('express-validator');
const { ATTENDANCE_STATUSES, LEAVE_TYPES } = require('../config/constants');

const markAttendanceRules = [
  body('employeeId').optional().isInt({ min: 1 }).withMessage('Valid employee ID is required.'),
  body('date').optional().matches(/^\d{4}-\d{2}-\d{2}$/).withMessage('Date must be in YYYY-MM-DD format.'),
  body('status').isIn(ATTENDANCE_STATUSES).withMessage('Invalid attendance status.'),
  body('checkIn').optional({ values: 'falsy' }).matches(/^\d{2}:\d{2}$/).withMessage('Check-in time must be HH:MM.'),
  body('checkOut').optional({ values: 'falsy' }).matches(/^\d{2}:\d{2}$/).withMessage('Check-out time must be HH:MM.'),
  body('notes').optional().trim().isLength({ max: 300 }).withMessage('Notes cannot exceed 300 characters.'),
];

const applyLeaveRules = [
  body('leaveType').isIn(LEAVE_TYPES).withMessage('Invalid leave type.'),
  body('startDate').matches(/^\d{4}-\d{2}-\d{2}$/).withMessage('Start date must be YYYY-MM-DD.'),
  body('endDate').matches(/^\d{4}-\d{2}-\d{2}$/).withMessage('End date must be YYYY-MM-DD.'),
  body('reason').trim().isLength({ min: 5, max: 500 }).withMessage('Please provide a leave reason (5-500 characters).'),
];

const reviewLeaveRules = [
  param('id').isInt({ min: 1 }).withMessage('Invalid leave request ID.'),
  body('status').isIn(['approved', 'rejected']).withMessage('Status must be approved or rejected.'),
  body('reviewRemarks').optional().trim().isLength({ max: 400 }).withMessage('Remarks too long.'),
];

const payrollRules = [
  body('employeeId').isInt({ min: 1 }).withMessage('Valid employee ID is required.'),
  body('payPeriod').matches(/^\d{4}-\d{2}$/).withMessage('Pay period must be YYYY-MM.'),
  body('basicSalary').optional().isFloat({ min: 0 }).withMessage('Basic salary must be non-negative.'),
  body('hra').optional().isFloat({ min: 0 }).withMessage('HRA must be non-negative.'),
  body('allowances').optional().isFloat({ min: 0 }).withMessage('Allowances must be non-negative.'),
  body('bonus').optional().isFloat({ min: 0 }).withMessage('Bonus must be non-negative.'),
  body('taxDeduction').optional().isFloat({ min: 0 }).withMessage('Tax deduction must be non-negative.'),
  body('pfDeduction').optional().isFloat({ min: 0 }).withMessage('PF deduction must be non-negative.'),
  body('otherDeductions').optional().isFloat({ min: 0 }).withMessage('Other deductions must be non-negative.'),
  body('status').optional().isIn(['draft', 'processed', 'paid']).withMessage('Invalid payroll status.'),
  body('paymentDate').optional({ values: 'falsy' }).matches(/^\d{4}-\d{2}-\d{2}$/).withMessage('Payment date must be YYYY-MM-DD.'),
  body('notes').optional().trim().isLength({ max: 300 }).withMessage('Notes too long.'),
];

module.exports = {
  markAttendanceRules,
  applyLeaveRules,
  reviewLeaveRules,
  payrollRules,
};
