const payrollService = require('../services/payrollService');
const { canAccessEmployee } = require('../middleware/rbac');
const { ForbiddenError } = require('../utils/errors');
const { ROLES } = require('../config/constants');
const { logActivity } = require('../services/activityLogService');

const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

const list = asyncHandler(async (req, res) => {
  let { employeeId, payPeriod, status } = req.query;

  if (req.user.role === ROLES.EMPLOYEE || req.user.role === ROLES.MANAGER) {
    if (employeeId && Number(employeeId) !== req.user.employeeId) {
      throw new ForbiddenError('You can only view your own payroll records.');
    }
    employeeId = req.user.employeeId;
    if (!employeeId) return res.json({ success: true, count: 0, data: [] });
  }

  const records = payrollService.listPayroll({ employeeId, payPeriod, status });
  res.json({ success: true, count: records.length, data: records });
});

const getById = asyncHandler(async (req, res) => {
  const rec = payrollService.getPayrollById(req.params.id);
  if (req.user.role !== ROLES.ADMIN && !canAccessEmployee(req.user, rec.employeeId)) {
    throw new ForbiddenError('You do not have permission to view this payroll record.');
  }
  if (req.user.role === ROLES.MANAGER && rec.employeeId !== req.user.employeeId) {
    throw new ForbiddenError('Managers can only view their own salary details.');
  }
  res.json({ success: true, data: rec });
});

const create = asyncHandler(async (req, res) => {
  const rec = payrollService.createPayroll(req.body, req.user.id);
  await logActivity({
    req,
    action: 'PAYROLL_CREATE',
    entityType: 'payroll',
    entityId: rec.id,
    details: { employeeId: rec.employeeId, payPeriod: rec.payPeriod, netSalary: rec.netSalary },
  });
  res.status(201).json({ success: true, message: 'Payroll record created.', data: rec });
});

const generateBulk = asyncHandler(async (req, res) => {
  const { payPeriod } = req.body;
  if (!/^\d{4}-\d{2}$/.test(String(payPeriod || ''))) {
    return res.status(400).json({ success: false, message: 'Valid payPeriod (YYYY-MM) is required.' });
  }
  const result = payrollService.generateMonthlyPayrollForAll(payPeriod, req.user.id);
  await logActivity({
    req,
    action: 'PAYROLL_BULK_GENERATE',
    entityType: 'payroll',
    details: { payPeriod, createdCount: result.createdCount, skippedCount: result.skippedCount },
  });
  res.status(201).json({
    success: true,
    message: `Generated ${result.createdCount} payroll record(s) for ${payPeriod} (${result.skippedCount} skipped).`,
    data: result,
  });
});

const update = asyncHandler(async (req, res) => {
  const rec = payrollService.updatePayroll(req.params.id, req.body);
  await logActivity({
    req,
    action: 'PAYROLL_UPDATE',
    entityType: 'payroll',
    entityId: rec.id,
    details: { status: rec.status, netSalary: rec.netSalary },
  });
  res.json({ success: true, message: 'Payroll record updated.', data: rec });
});

module.exports = {
  list,
  getById,
  create,
  generateBulk,
  update,
};
