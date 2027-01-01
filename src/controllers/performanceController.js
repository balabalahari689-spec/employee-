const performanceService = require('../services/performanceService');
const { canAccessEmployee, canManageEmployee, getManagedEmployeeIds } = require('../middleware/rbac');
const { listActivityLogs, logActivity } = require('../services/activityLogService');
const { ForbiddenError } = require('../utils/errors');
const { ROLES } = require('../config/constants');

const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

function resolveScope(req, requestedEmployeeId) {
  if (requestedEmployeeId) {
    if (!canAccessEmployee(req.user, requestedEmployeeId)) {
      throw new ForbiddenError('You do not have permission to access this employee’s performance records.');
    }
    return { employeeId: Number(requestedEmployeeId), restrictToIds: null };
  }
  if (req.user.role === ROLES.MANAGER) {
    const teamIds = req.user.employeeId ? getManagedEmployeeIds(req.user.employeeId) : [];
    return { employeeId: undefined, restrictToIds: req.user.employeeId ? [req.user.employeeId, ...teamIds] : [] };
  }
  if (req.user.role === ROLES.EMPLOYEE) {
    return { employeeId: req.user.employeeId || -1, restrictToIds: null };
  }
  return { employeeId: undefined, restrictToIds: null };
}

// ---------- GOALS ----------
const listGoals = asyncHandler(async (req, res) => {
  const scope = resolveScope(req, req.query.employeeId);
  const data = await performanceService.listGoals({ ...scope, period: req.query.period, status: req.query.status });
  res.json({ success: true, count: data.length, data });
});

const createGoal = asyncHandler(async (req, res) => {
  if (!canManageEmployee(req.user, req.body.employeeId)) {
    throw new ForbiddenError('You do not have permission to assign goals to this employee.');
  }
  const goal = await performanceService.createGoal(req.body, req.user);
  await logActivity({
    req,
    action: 'GOAL_CREATE',
    entityType: 'goal',
    entityId: goal._id,
    details: { employeeId: goal.employeeId, title: goal.title },
  });
  res.status(201).json({ success: true, message: 'Goal assigned successfully.', data: goal });
});

const updateGoal = asyncHandler(async (req, res) => {
  const existing = await performanceService.getGoalById(req.params.id);
  const isOwner = req.user.employeeId && req.user.employeeId === existing.employeeId;
  if (!canManageEmployee(req.user, existing.employeeId) && !isOwner) {
    throw new ForbiddenError('You do not have permission to update this goal.');
  }

  // Employees can only update progress/status on their own goals
  const payload =
    isOwner && req.user.role === ROLES.EMPLOYEE
      ? { currentValue: req.body.currentValue, status: req.body.status }
      : req.body;

  const goal = await performanceService.updateGoal(req.params.id, payload);
  await logActivity({
    req,
    action: 'GOAL_UPDATE',
    entityType: 'goal',
    entityId: goal._id,
    details: { employeeId: goal.employeeId, progressPercent: goal.progressPercent },
  });
  res.json({ success: true, message: 'Goal updated successfully.', data: goal });
});

const deleteGoal = asyncHandler(async (req, res) => {
  const existing = await performanceService.getGoalById(req.params.id);
  if (!canManageEmployee(req.user, existing.employeeId)) {
    throw new ForbiddenError('You do not have permission to delete this goal.');
  }
  await performanceService.deleteGoal(req.params.id);
  await logActivity({
    req,
    action: 'GOAL_DELETE',
    entityType: 'goal',
    entityId: req.params.id,
  });
  res.json({ success: true, message: 'Goal deleted successfully.' });
});

// ---------- KPIs ----------
const listKpis = asyncHandler(async (req, res) => {
  const scope = resolveScope(req, req.query.employeeId);
  const data = await performanceService.listKpiLogs({ ...scope, period: req.query.period, category: req.query.category });
  res.json({ success: true, count: data.length, data });
});

const createKpi = asyncHandler(async (req, res) => {
  if (!canManageEmployee(req.user, req.body.employeeId)) {
    throw new ForbiddenError('You do not have permission to log KPIs for this employee.');
  }
  const kpi = await performanceService.createKpiLog(req.body, req.user);
  await logActivity({
    req,
    action: 'KPI_CREATE',
    entityType: 'kpi_log',
    entityId: kpi._id,
    details: { employeeId: kpi.employeeId, metricName: kpi.metricName, achievementScore: kpi.achievementScore },
  });
  res.status(201).json({ success: true, message: 'KPI recorded successfully.', data: kpi });
});

const updateKpi = asyncHandler(async (req, res) => {
  const kpi = await performanceService.updateKpiLog(req.params.id, req.body);
  if (!canManageEmployee(req.user, kpi.employeeId)) {
    throw new ForbiddenError('You do not have permission to update this KPI.');
  }
  res.json({ success: true, message: 'KPI updated successfully.', data: kpi });
});

const deleteKpi = asyncHandler(async (req, res) => {
  const deleted = await performanceService.deleteKpiLog(req.params.id);
  await logActivity({ req, action: 'KPI_DELETE', entityType: 'kpi_log', entityId: deleted._id });
  res.json({ success: true, message: 'KPI deleted successfully.' });
});

// ---------- FEEDBACK ----------
const listFeedback = asyncHandler(async (req, res) => {
  const scope = resolveScope(req, req.query.employeeId);
  const data = await performanceService.listFeedback({ ...scope, period: req.query.period });
  res.json({ success: true, count: data.length, data });
});

const createFeedback = asyncHandler(async (req, res) => {
  const targetId = Number(req.body.employeeId);
  // Admins and managers can submit manager/hr feedback; peers can submit peer feedback (not for themselves unless self)
  if (req.user.role === ROLES.EMPLOYEE && req.body.feedbackType === 'manager') {
    throw new ForbiddenError('Employees cannot submit manager feedback.');
  }
  if (req.user.role === ROLES.MANAGER && !canManageEmployee(req.user, targetId) && req.body.feedbackType === 'manager') {
    throw new ForbiddenError('You can only submit manager feedback for your direct team.');
  }
  const fb = await performanceService.createFeedback(req.body, req.user);
  await logActivity({
    req,
    action: 'FEEDBACK_CREATE',
    entityType: 'feedback',
    entityId: fb._id,
    details: { employeeId: fb.employeeId, feedbackType: fb.feedbackType, rating: fb.rating },
  });
  res.status(201).json({ success: true, message: 'Feedback submitted successfully.', data: fb });
});

// ---------- REVIEWS ----------
const listReviews = asyncHandler(async (req, res) => {
  const scope = resolveScope(req, req.query.employeeId);
  const data = await performanceService.listReviews({ ...scope, period: req.query.period, rating: req.query.rating });
  res.json({ success: true, count: data.length, data });
});

const previewReview = asyncHandler(async (req, res) => {
  const targetId = Number(req.query.employeeId);
  if (!canAccessEmployee(req.user, targetId)) {
    throw new ForbiddenError('You do not have permission to preview this performance score.');
  }
  const preview = await performanceService.calculatePerformancePreview({
    employeeId: targetId,
    period: req.query.period,
    learningOverride: req.query.learningOverride,
  });
  res.json({ success: true, data: preview });
});

const calculateReview = asyncHandler(async (req, res) => {
  if (!canManageEmployee(req.user, req.body.employeeId)) {
    throw new ForbiddenError('You do not have permission to review this employee.');
  }
  const review = await performanceService.calculateAndSaveReview(req.body, req.user);
  await logActivity({
    req,
    action: 'PERFORMANCE_REVIEW_SAVE',
    entityType: 'performance_review',
    entityId: review._id,
    details: { employeeId: review.employeeId, period: review.period, finalScore: review.finalScore, rating: review.rating },
  });
  res.status(201).json({
    success: true,
    message: `Performance review saved: ${review.finalScore} (${review.rating}).`,
    data: review,
  });
});

// ---------- ACTIVITY LOGS ----------
const activityLogs = asyncHandler(async (req, res) => {
  const logs = await listActivityLogs(req.query);
  res.json({ success: true, count: logs.length, data: logs });
});

module.exports = {
  listGoals,
  createGoal,
  updateGoal,
  deleteGoal,
  listKpis,
  createKpi,
  updateKpi,
  deleteKpi,
  listFeedback,
  createFeedback,
  listReviews,
  previewReview,
  calculateReview,
  activityLogs,
};
