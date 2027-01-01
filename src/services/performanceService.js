const Goal = require('../models/Goal');
const KpiLog = require('../models/KpiLog');
const Feedback = require('../models/Feedback');
const PerformanceReview = require('../models/PerformanceReview');
const { ensureMongoConnected } = require('../config/mongo');
const { PERFORMANCE_WEIGHTS, getPerformanceRating } = require('../config/constants');
const { ensureEmployeeExists } = require('./employeeService');
const { getEmployeeAttendanceRate } = require('./attendanceService');
const { NotFoundError } = require('../utils/errors');
const { currentQuarterPeriod, todayISO } = require('../utils/dates');

function round2(n) {
  return Math.round((Number(n) || 0) * 100) / 100;
}

// ---------- GOALS ----------
async function createGoal(payload, actor) {
  ensureMongoConnected();
  const employee = ensureEmployeeExists(payload.employeeId);

  const goal = await Goal.create({
    employeeId: employee.id,
    employeeName: employee.fullName,
    title: payload.title,
    description: payload.description || '',
    category: payload.category || 'delivery',
    targetValue: Number(payload.targetValue ?? 100),
    currentValue: Number(payload.currentValue ?? 0),
    unit: payload.unit || '%',
    weight: Number(payload.weight ?? 100),
    priority: payload.priority || 'medium',
    dueDate: payload.dueDate,
    period: payload.period || currentQuarterPeriod(),
    status: payload.status || 'not_started',
    assignedByUserId: actor.id,
    assignedByName: actor.fullName || actor.email,
  });

  return goal.toObject();
}

async function listGoals({ employeeId, period, status, restrictToIds = null } = {}) {
  ensureMongoConnected();
  const filter = {};
  if (employeeId) {
    filter.employeeId = Number(employeeId);
  } else if (Array.isArray(restrictToIds)) {
    if (restrictToIds.length === 0) return [];
    filter.employeeId = { $in: restrictToIds };
  }
  if (period) filter.period = period;
  if (status) filter.status = status;

  return Goal.find(filter).sort({ createdAt: -1 }).lean();
}

async function getGoalById(id) {
  ensureMongoConnected();
  const goal = await Goal.findById(id).lean();
  if (!goal) throw new NotFoundError('Goal not found.');
  return goal;
}

async function updateGoal(id, payload) {
  ensureMongoConnected();
  const goal = await Goal.findById(id);
  if (!goal) throw new NotFoundError('Goal not found.');

  const fields = ['title', 'description', 'category', 'targetValue', 'currentValue', 'unit', 'weight', 'status', 'priority', 'dueDate', 'period'];
  for (const field of fields) {
    if (payload[field] !== undefined) {
      goal[field] = payload[field];
    }
  }
  await goal.save();
  return goal.toObject();
}

async function deleteGoal(id) {
  ensureMongoConnected();
  const deleted = await Goal.findByIdAndDelete(id).lean();
  if (!deleted) throw new NotFoundError('Goal not found.');
  return deleted;
}

// ---------- KPI LOGS ----------
async function createKpiLog(payload, actor) {
  ensureMongoConnected();
  const employee = ensureEmployeeExists(payload.employeeId);

  const kpi = await KpiLog.create({
    employeeId: employee.id,
    employeeName: employee.fullName,
    metricName: payload.metricName,
    category: payload.category || 'productivity',
    targetValue: Number(payload.targetValue),
    actualValue: Number(payload.actualValue),
    unit: payload.unit || 'pts',
    period: payload.period || currentQuarterPeriod(),
    recordedDate: payload.recordedDate || todayISO(),
    notes: payload.notes || '',
    recordedByUserId: actor.id,
    recordedByName: actor.fullName || actor.email,
  });

  return kpi.toObject();
}

async function listKpiLogs({ employeeId, period, category, restrictToIds = null } = {}) {
  ensureMongoConnected();
  const filter = {};
  if (employeeId) {
    filter.employeeId = Number(employeeId);
  } else if (Array.isArray(restrictToIds)) {
    if (restrictToIds.length === 0) return [];
    filter.employeeId = { $in: restrictToIds };
  }
  if (period) filter.period = period;
  if (category) filter.category = category;

  return KpiLog.find(filter).sort({ recordedDate: -1, createdAt: -1 }).lean();
}

async function updateKpiLog(id, payload) {
  ensureMongoConnected();
  const kpi = await KpiLog.findById(id);
  if (!kpi) throw new NotFoundError('KPI record not found.');

  for (const field of ['metricName', 'category', 'targetValue', 'actualValue', 'unit', 'period', 'recordedDate', 'notes']) {
    if (payload[field] !== undefined) kpi[field] = payload[field];
  }
  await kpi.save();
  return kpi.toObject();
}

async function deleteKpiLog(id) {
  ensureMongoConnected();
  const deleted = await KpiLog.findByIdAndDelete(id).lean();
  if (!deleted) throw new NotFoundError('KPI record not found.');
  return deleted;
}

// ---------- FEEDBACK ----------
async function createFeedback(payload, actor) {
  ensureMongoConnected();
  const employee = ensureEmployeeExists(payload.employeeId);

  const fb = await Feedback.create({
    employeeId: employee.id,
    employeeName: employee.fullName,
    fromUserId: actor.id,
    fromName: actor.fullName || actor.email,
    feedbackType: payload.feedbackType || (actor.role === 'manager' ? 'manager' : actor.role === 'admin' ? 'hr' : 'peer'),
    rating: Number(payload.rating),
    learningScore:
      payload.learningScore !== undefined && payload.learningScore !== null && payload.learningScore !== ''
        ? Number(payload.learningScore)
        : null,
    period: payload.period || currentQuarterPeriod(),
    comments: payload.comments,
    strengths: payload.strengths || '',
    improvements: payload.improvements || '',
  });

  return fb.toObject();
}

async function listFeedback({ employeeId, period, restrictToIds = null } = {}) {
  ensureMongoConnected();
  const filter = {};
  if (employeeId) {
    filter.employeeId = Number(employeeId);
  } else if (Array.isArray(restrictToIds)) {
    if (restrictToIds.length === 0) return [];
    filter.employeeId = { $in: restrictToIds };
  }
  if (period) filter.period = period;

  return Feedback.find(filter).sort({ createdAt: -1 }).lean();
}

// ---------- PERFORMANCE CALCULATION ----------
/**
 * Computes weighted performance score reading Attendance from SQLite
 * and Goals, KPIs, Feedback, Learning from MongoDB.
 */
async function calculatePerformancePreview({ employeeId, period = currentQuarterPeriod(), learningOverride = null }) {
  ensureMongoConnected();
  const employee = ensureEmployeeExists(employeeId);

  const [goals, kpis, feedbacks] = await Promise.all([
    Goal.find({ employeeId: employee.id, period, status: { $ne: 'cancelled' } }).lean(),
    KpiLog.find({ employeeId: employee.id, period }).lean(),
    Feedback.find({ employeeId: employee.id, period }).lean(),
  ]);

  // 1. Goals Score (weighted average of progressPercent)
  let goalsScore = 0;
  if (goals.length > 0) {
    const totalWeight = goals.reduce((acc, g) => acc + (Number(g.weight) || 1), 0);
    const weightedSum = goals.reduce((acc, g) => acc + (Number(g.progressPercent) || 0) * (Number(g.weight) || 1), 0);
    goalsScore = round2(Math.min(100, weightedSum / totalWeight));
  }

  // 2. KPIs Score (average achievementScore)
  let kpisScore = 0;
  if (kpis.length > 0) {
    kpisScore = round2(kpis.reduce((acc, k) => acc + (Number(k.achievementScore) || 0), 0) / kpis.length);
  }

  // 3. Attendance Score (directly from SQLite!)
  const attendanceStats = getEmployeeAttendanceRate(employee.id);
  const attendanceScore = round2(attendanceStats.rate);

  // 4. Feedback Score (average rating 1-5 scaled to 0-100)
  let feedbackScore = 0;
  if (feedbacks.length > 0) {
    const avgRating = feedbacks.reduce((acc, f) => acc + (Number(f.rating) || 0), 0) / feedbacks.length;
    feedbackScore = round2(Math.min(100, avgRating * 20));
  }

  // 5. Learning & Initiative Score
  let learningScore = 0;
  if (learningOverride !== null && learningOverride !== undefined && learningOverride !== '') {
    learningScore = round2(Math.min(100, Math.max(0, Number(learningOverride))));
  } else {
    const samples = [];
    for (const f of feedbacks) {
      if (typeof f.learningScore === 'number') samples.push(f.learningScore);
    }
    for (const g of goals) {
      if (g.category === 'learning' || g.category === 'innovation') samples.push(g.progressPercent);
    }
    for (const k of kpis) {
      if (k.category === 'learning' || k.category === 'initiative') samples.push(k.achievementScore);
    }
    if (samples.length > 0) {
      learningScore = round2(samples.reduce((a, b) => a + b, 0) / samples.length);
    } else if (goals.length > 0 || kpis.length > 0) {
      // Fall back to initiative proxy from active goal/kpi engagement if no explicit learning logs yet
      learningScore = round2((goalsScore + kpisScore) / 2);
    }
  }

  const finalScore = round2(
    goalsScore * PERFORMANCE_WEIGHTS.goals +
      kpisScore * PERFORMANCE_WEIGHTS.kpis +
      attendanceScore * PERFORMANCE_WEIGHTS.attendance +
      feedbackScore * PERFORMANCE_WEIGHTS.feedback +
      learningScore * PERFORMANCE_WEIGHTS.learning
  );

  const rating = getPerformanceRating(finalScore);

  return {
    employeeId: employee.id,
    employeeName: employee.fullName,
    departmentName: employee.departmentName,
    period,
    scores: {
      goals: goalsScore,
      kpis: kpisScore,
      attendance: attendanceScore,
      feedback: feedbackScore,
      learning: learningScore,
    },
    weights: { ...PERFORMANCE_WEIGHTS },
    finalScore,
    rating,
    metricsSnapshot: {
      goalsCount: goals.length,
      kpisCount: kpis.length,
      feedbackCount: feedbacks.length,
      attendancePresentDays: attendanceStats.presentDays,
      attendanceTotalDays: attendanceStats.totalDays,
    },
  };
}

async function calculateAndSaveReview({ employeeId, period = currentQuarterPeriod(), learningOverride = null, remarks = '' }, actor) {
  const preview = await calculatePerformancePreview({ employeeId, period, learningOverride });

  const review = await PerformanceReview.findOneAndUpdate(
    { employeeId: preview.employeeId, period: preview.period },
    {
      $set: {
        ...preview,
        remarks: remarks.trim(),
        reviewerUserId: actor.id,
        reviewerName: actor.fullName || actor.email,
        reviewedAt: new Date(),
      },
    },
    { new: true, upsert: true, runValidators: true }
  ).lean();

  return review;
}

async function listReviews({ employeeId, period, rating, restrictToIds = null } = {}) {
  ensureMongoConnected();
  const filter = {};
  if (employeeId) {
    filter.employeeId = Number(employeeId);
  } else if (Array.isArray(restrictToIds)) {
    if (restrictToIds.length === 0) return [];
    filter.employeeId = { $in: restrictToIds };
  }
  if (period) filter.period = period;
  if (rating) filter.rating = rating;

  return PerformanceReview.find(filter).sort({ reviewedAt: -1, finalScore: -1 }).lean();
}

module.exports = {
  createGoal,
  listGoals,
  getGoalById,
  updateGoal,
  deleteGoal,
  createKpiLog,
  listKpiLogs,
  updateKpiLog,
  deleteKpiLog,
  createFeedback,
  listFeedback,
  calculatePerformancePreview,
  calculateAndSaveReview,
  listReviews,
};
