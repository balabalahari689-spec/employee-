const express = require('express');
const performanceController = require('../controllers/performanceController');
const { authenticate } = require('../middleware/auth');
const { authorize } = require('../middleware/rbac');
const { handleValidation } = require('../middleware/validate');
const {
  createGoalRules,
  updateGoalRules,
  createKpiRules,
  createFeedbackRules,
  calculateReviewRules,
} = require('../validators/performanceValidators');
const { ROLES } = require('../config/constants');

const router = express.Router();

router.use(authenticate);

// Goals
router.get('/goals', performanceController.listGoals);
router.post('/goals', authorize(ROLES.ADMIN, ROLES.MANAGER), createGoalRules, handleValidation, performanceController.createGoal);
router.put('/goals/:id', updateGoalRules, handleValidation, performanceController.updateGoal);
router.delete('/goals/:id', authorize(ROLES.ADMIN, ROLES.MANAGER), performanceController.deleteGoal);

// KPIs
router.get('/kpis', performanceController.listKpis);
router.post('/kpis', authorize(ROLES.ADMIN, ROLES.MANAGER), createKpiRules, handleValidation, performanceController.createKpi);
router.put('/kpis/:id', authorize(ROLES.ADMIN, ROLES.MANAGER), performanceController.updateKpi);
router.delete('/kpis/:id', authorize(ROLES.ADMIN), performanceController.deleteKpi);

// Feedback
router.get('/feedback', performanceController.listFeedback);
router.post('/feedback', createFeedbackRules, handleValidation, performanceController.createFeedback);

// Performance Reviews & Auto Calculation
router.get('/reviews', performanceController.listReviews);
router.get('/reviews/preview', performanceController.previewReview);
router.post('/reviews/calculate', authorize(ROLES.ADMIN, ROLES.MANAGER), calculateReviewRules, handleValidation, performanceController.calculateReview);

// Activity Logs (Admin only)
router.get('/activity-logs', authorize(ROLES.ADMIN), performanceController.activityLogs);

module.exports = router;
