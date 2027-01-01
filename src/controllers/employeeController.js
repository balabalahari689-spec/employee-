const employeeService = require('../services/employeeService');
const { canAccessEmployee, getManagedEmployeeIds } = require('../middleware/rbac');
const { ForbiddenError } = require('../utils/errors');
const { ROLES } = require('../config/constants');
const { logActivity } = require('../services/activityLogService');

const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

const list = asyncHandler(async (req, res) => {
  const { search, departmentId, status, role, managerId } = req.query;
  let restrictToIds = null;

  if (req.user.role === ROLES.MANAGER) {
    const teamIds = req.user.employeeId ? getManagedEmployeeIds(req.user.employeeId) : [];
    restrictToIds = req.user.employeeId ? [req.user.employeeId, ...teamIds] : [];
  } else if (req.user.role === ROLES.EMPLOYEE) {
    restrictToIds = req.user.employeeId ? [req.user.employeeId] : [];
  }

  const employees = employeeService.listEmployees({ search, departmentId, status, role, managerId, restrictToIds });
  res.json({ success: true, count: employees.length, data: employees });
});

const listManagers = asyncHandler(async (req, res) => {
  const managers = employeeService.listManagers();
  res.json({ success: true, data: managers });
});

const getById = asyncHandler(async (req, res) => {
  const targetId = Number(req.params.id);
  if (!canAccessEmployee(req.user, targetId)) {
    throw new ForbiddenError('You do not have permission to view this employee.');
  }
  const employee = employeeService.getEmployeeById(targetId);
  res.json({ success: true, data: employee });
});

const create = asyncHandler(async (req, res) => {
  const employee = await employeeService.createEmployeeWithUser(req.body);
  await logActivity({
    req,
    action: 'EMPLOYEE_CREATE',
    entityType: 'employee',
    entityId: employee.id,
    details: { employeeCode: employee.employeeCode, email: employee.email, role: employee.role },
  });
  res.status(201).json({ success: true, message: 'Employee and login account created successfully.', data: employee });
});

const update = asyncHandler(async (req, res) => {
  const targetId = Number(req.params.id);
  const employee = employeeService.updateEmployee(targetId, req.body);
  await logActivity({
    req,
    action: 'EMPLOYEE_UPDATE',
    entityType: 'employee',
    entityId: employee.id,
    details: { updatedFields: Object.keys(req.body) },
  });
  res.json({ success: true, message: 'Employee updated successfully.', data: employee });
});

const deactivate = asyncHandler(async (req, res) => {
  const targetId = Number(req.params.id);
  if (req.user.employeeId && req.user.employeeId === targetId) {
    throw new ForbiddenError('You cannot deactivate your own account.');
  }
  const employee = employeeService.deactivateEmployee(targetId);
  await logActivity({
    req,
    action: 'EMPLOYEE_DEACTIVATE',
    entityType: 'employee',
    entityId: employee.id,
    details: { email: employee.email },
  });
  res.json({ success: true, message: 'Employee deactivated successfully.', data: employee });
});

module.exports = {
  list,
  listManagers,
  getById,
  create,
  update,
  deactivate,
};
