const leaveService = require('../services/leaveService');
const { canManageEmployee, canAccessEmployee, getManagedEmployeeIds } = require('../middleware/rbac');
const { ForbiddenError, ValidationError } = require('../utils/errors');
const { ROLES } = require('../config/constants');
const { logActivity } = require('../services/activityLogService');

const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

const list = asyncHandler(async (req, res) => {
  const { employeeId, status, leaveType } = req.query;
  let restrictToIds = null;

  if (employeeId) {
    if (!canAccessEmployee(req.user, employeeId)) {
      throw new ForbiddenError('You cannot view leave requests for this employee.');
    }
  } else if (req.user.role === ROLES.MANAGER) {
    const teamIds = req.user.employeeId ? getManagedEmployeeIds(req.user.employeeId) : [];
    restrictToIds = req.user.employeeId ? [req.user.employeeId, ...teamIds] : [];
  } else if (req.user.role === ROLES.EMPLOYEE) {
    restrictToIds = req.user.employeeId ? [req.user.employeeId] : [];
  }

  const leaves = leaveService.listLeaves({ employeeId, status, leaveType, restrictToIds });
  res.json({ success: true, count: leaves.length, data: leaves });
});

const apply = asyncHandler(async (req, res) => {
  const targetEmployeeId = req.user.employeeId;
  if (!targetEmployeeId) {
    throw new ValidationError('No employee profile linked to this account.');
  }

  const leave = leaveService.applyLeave({
    employeeId: targetEmployeeId,
    leaveType: req.body.leaveType,
    startDate: req.body.startDate,
    endDate: req.body.endDate,
    reason: req.body.reason,
  });

  await logActivity({
    req,
    action: 'LEAVE_APPLY',
    entityType: 'leave_request',
    entityId: leave.id,
    details: { leaveType: leave.leaveType, startDate: leave.startDate, endDate: leave.endDate, days: leave.days },
  });

  res.status(201).json({ success: true, message: 'Leave request submitted successfully.', data: leave });
});

const review = asyncHandler(async (req, res) => {
  const leave = leaveService.getLeaveById(req.params.id);
  if (!canManageEmployee(req.user, leave.employeeId)) {
    throw new ForbiddenError('You do not have permission to review this leave request.');
  }

  const updated = leaveService.reviewLeave(req.params.id, {
    status: req.body.status,
    reviewRemarks: req.body.reviewRemarks,
    reviewerUserId: req.user.id,
  });

  await logActivity({
    req,
    action: req.body.status === 'approved' ? 'LEAVE_APPROVE' : 'LEAVE_REJECT',
    entityType: 'leave_request',
    entityId: updated.id,
    details: { employeeId: updated.employeeId, status: updated.status },
  });

  res.json({ success: true, message: `Leave request ${updated.status}.`, data: updated });
});

const cancel = asyncHandler(async (req, res) => {
  if (!req.user.employeeId) throw new ValidationError('No employee profile linked to your account.');
  const updated = leaveService.cancelLeave(req.params.id, req.user.employeeId);
  await logActivity({
    req,
    action: 'LEAVE_CANCEL',
    entityType: 'leave_request',
    entityId: updated.id,
  });
  res.json({ success: true, message: 'Leave request cancelled.', data: updated });
});

module.exports = {
  list,
  apply,
  review,
  cancel,
};
