const { body } = require('express-validator');
const { GOAL_STATUSES, FEEDBACK_TYPES } = require('../config/constants');

const createGoalRules = [
  body('employeeId').isInt({ min: 1 }).withMessage('Valid employee ID is required.'),
  body('title').trim().isLength({ min: 3, max: 160 }).withMessage('Goal title must be 3-160 characters.'),
  body('description').optional().trim().isLength({ max: 1000 }),
  body('category').optional().isIn(['delivery', 'quality', 'learning', 'leadership', 'collaboration', 'innovation']),
  body('targetValue').optional().isFloat({ min: 1 }).withMessage('Target value must be at least 1.'),
  body('currentValue').optional().isFloat({ min: 0 }).withMessage('Current value must be non-negative.'),
  body('unit').optional().trim().isLength({ max: 30 }),
  body('weight').optional().isFloat({ min: 1, max: 100 }),
  body('priority').optional().isIn(['low', 'medium', 'high', 'critical']),
  body('dueDate').matches(/^\d{4}-\d{2}-\d{2}$/).withMessage('Due date must be YYYY-MM-DD.'),
  body('period').optional().trim().isLength({ min: 4, max: 20 }),
];

const updateGoalRules = [
  body('title').optional().trim().isLength({ min: 3, max: 160 }),
  body('description').optional().trim().isLength({ max: 1000 }),
  body('targetValue').optional().isFloat({ min: 1 }),
  body('currentValue').optional().isFloat({ min: 0 }),
  body('status').optional().isIn(GOAL_STATUSES),
  body('priority').optional().isIn(['low', 'medium', 'high', 'critical']),
  body('dueDate').optional().matches(/^\d{4}-\d{2}-\d{2}$/),
];

const createKpiRules = [
  body('employeeId').isInt({ min: 1 }).withMessage('Valid employee ID is required.'),
  body('metricName').trim().isLength({ min: 2, max: 120 }).withMessage('Metric name is required.'),
  body('category').optional().isIn(['productivity', 'quality', 'efficiency', 'customer', 'learning', 'initiative']),
  body('targetValue').isFloat({ min: 0.01 }).withMessage('Target value must be greater than 0.'),
  body('actualValue').isFloat({ min: 0 }).withMessage('Actual value must be non-negative.'),
  body('unit').optional().trim().isLength({ max: 30 }),
  body('period').optional().trim().isLength({ min: 4, max: 20 }),
  body('recordedDate').optional().matches(/^\d{4}-\d{2}-\d{2}$/),
  body('notes').optional().trim().isLength({ max: 500 }),
];

const createFeedbackRules = [
  body('employeeId').isInt({ min: 1 }).withMessage('Valid employee ID is required.'),
  body('feedbackType').optional().isIn(FEEDBACK_TYPES),
  body('rating').isFloat({ min: 1, max: 5 }).withMessage('Rating must be between 1 and 5.'),
  body('learningScore').optional({ nullable: true }).isFloat({ min: 0, max: 100 }).withMessage('Learning score must be 0-100.'),
  body('period').optional().trim().isLength({ min: 4, max: 20 }),
  body('comments').trim().isLength({ min: 5, max: 1500 }).withMessage('Comments must be 5-1500 characters.'),
  body('strengths').optional().trim().isLength({ max: 600 }),
  body('improvements').optional().trim().isLength({ max: 600 }),
];

const calculateReviewRules = [
  body('employeeId').isInt({ min: 1 }).withMessage('Valid employee ID is required.'),
  body('period').optional().trim().isLength({ min: 4, max: 20 }),
  body('learningOverride').optional({ nullable: true }).isFloat({ min: 0, max: 100 }),
  body('remarks').optional().trim().isLength({ max: 2000 }),
];

module.exports = {
  createGoalRules,
  updateGoalRules,
  createKpiRules,
  createFeedbackRules,
  calculateReviewRules,
};
