const ROLES = Object.freeze({
  ADMIN: 'admin',
  MANAGER: 'manager',
  EMPLOYEE: 'employee',
});

const ROLE_LABELS = Object.freeze({
  admin: 'Admin / HR',
  manager: 'Manager',
  employee: 'Employee',
});

const LEAVE_TYPES = Object.freeze([
  'casual',
  'sick',
  'earned',
  'unpaid',
  'maternity',
  'paternity',
]);

const LEAVE_STATUSES = Object.freeze(['pending', 'approved', 'rejected', 'cancelled']);

const ATTENDANCE_STATUSES = Object.freeze(['present', 'absent', 'half_day', 'late', 'on_leave']);

const GOAL_STATUSES = Object.freeze(['not_started', 'in_progress', 'completed', 'overdue', 'cancelled']);

const FEEDBACK_TYPES = Object.freeze(['manager', 'peer', 'self', 'hr']);

const PERFORMANCE_WEIGHTS = Object.freeze({
  goals: 0.35,
  kpis: 0.25,
  attendance: 0.15,
  feedback: 0.15,
  learning: 0.10,
});

const DEFAULT_LEAVE_ALLOWANCE = Object.freeze({
  casual: 12,
  sick: 10,
  earned: 15,
});

function getPerformanceRating(score) {
  if (score >= 90) return 'Outstanding';
  if (score >= 75) return 'Exceeds Expectations';
  if (score >= 60) return 'Meets Expectations';
  if (score >= 40) return 'Needs Improvement';
  return 'Unsatisfactory';
}

module.exports = {
  ROLES,
  ROLE_LABELS,
  LEAVE_TYPES,
  LEAVE_STATUSES,
  ATTENDANCE_STATUSES,
  GOAL_STATUSES,
  FEEDBACK_TYPES,
  PERFORMANCE_WEIGHTS,
  DEFAULT_LEAVE_ALLOWANCE,
  getPerformanceRating,
};
