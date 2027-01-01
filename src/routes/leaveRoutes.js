const express = require('express');
const leaveController = require('../controllers/leaveController');
const { authenticate } = require('../middleware/auth');
const { authorize } = require('../middleware/rbac');
const { handleValidation } = require('../middleware/validate');
const { applyLeaveRules, reviewLeaveRules } = require('../validators/hrValidators');
const { ROLES } = require('../config/constants');

const router = express.Router();

router.use(authenticate);

router.get('/', leaveController.list);
router.post('/', applyLeaveRules, handleValidation, leaveController.apply);
router.patch('/:id/review', authorize(ROLES.ADMIN, ROLES.MANAGER), reviewLeaveRules, handleValidation, leaveController.review);
router.patch('/:id/cancel', leaveController.cancel);

module.exports = router;
