const { body, param } = require('express-validator');

const createEmployeeRules = [
  body('firstName').trim().isLength({ min: 2, max: 60 }).withMessage('First name must be 2-60 characters.'),
  body('lastName').trim().isLength({ min: 1, max: 60 }).withMessage('Last name must be 1-60 characters.'),
  body('email').trim().isEmail().withMessage('Valid email address is required.').normalizeEmail(),
  body('password')
    .isString()
    .isLength({ min: 8 })
    .withMessage('Initial password must be at least 8 characters long.'),
  body('role').optional().isIn(['admin', 'manager', 'employee']).withMessage('Invalid role.'),
  body('phone').optional({ values: 'falsy' }).trim().isLength({ min: 7, max: 20 }).withMessage('Phone number looks invalid.'),
  body('departmentId').optional({ values: 'null' }).isInt({ min: 1 }).withMessage('Invalid department ID.'),
  body('managerId').optional({ values: 'null' }).isInt({ min: 1 }).withMessage('Invalid manager ID.'),
  body('designation').trim().isLength({ min: 2, max: 100 }).withMessage('Designation is required.'),
  body('employmentType').optional().isIn(['full_time', 'part_time', 'contract', 'intern']).withMessage('Invalid employment type.'),
  body('joinDate').isISO8601().withMessage('Valid join date (YYYY-MM-DD) is required.'),
  body('baseSalary').isFloat({ min: 0 }).withMessage('Base salary must be a non-negative number.'),
];

const updateEmployeeRules = [
  param('id').isInt({ min: 1 }).withMessage('Invalid employee ID.'),
  body('firstName').optional().trim().isLength({ min: 2, max: 60 }).withMessage('First name must be 2-60 characters.'),
  body('lastName').optional().trim().isLength({ min: 1, max: 60 }).withMessage('Last name must be 1-60 characters.'),
  body('email').optional().trim().isEmail().withMessage('Valid email address is required.').normalizeEmail(),
  body('role').optional().isIn(['admin', 'manager', 'employee']).withMessage('Invalid role.'),
  body('phone').optional({ values: 'falsy' }).trim().isLength({ min: 7, max: 20 }).withMessage('Phone number looks invalid.'),
  body('departmentId').optional({ nullable: true }).custom((v) => v === null || v === '' || (Number.isInteger(Number(v)) && Number(v) > 0)).withMessage('Invalid department ID.'),
  body('managerId').optional({ nullable: true }).custom((v) => v === null || v === '' || (Number.isInteger(Number(v)) && Number(v) > 0)).withMessage('Invalid manager ID.'),
  body('designation').optional().trim().isLength({ min: 2, max: 100 }).withMessage('Designation must be 2-100 characters.'),
  body('employmentType').optional().isIn(['full_time', 'part_time', 'contract', 'intern']).withMessage('Invalid employment type.'),
  body('joinDate').optional().isISO8601().withMessage('Invalid join date.'),
  body('baseSalary').optional().isFloat({ min: 0 }).withMessage('Base salary must be a non-negative number.'),
  body('status').optional().isIn(['active', 'inactive', 'on_leave', 'terminated']).withMessage('Invalid status.'),
];

const departmentRules = [
  body('name').trim().isLength({ min: 2, max: 80 }).withMessage('Department name must be 2-80 characters.'),
  body('code').trim().isLength({ min: 2, max: 16 }).withMessage('Department code must be 2-16 characters.'),
  body('description').optional().trim().isLength({ max: 500 }).withMessage('Description too long.'),
  body('budget').optional().isFloat({ min: 0 }).withMessage('Budget must be a non-negative number.'),
  body('headEmployeeId').optional({ nullable: true }).custom((v) => v === null || v === '' || (Number.isInteger(Number(v)) && Number(v) > 0)).withMessage('Invalid department head ID.'),
];

module.exports = {
  createEmployeeRules,
  updateEmployeeRules,
  departmentRules,
};
