const express = require('express');
const attendanceController = require('../controllers/attendanceController');
const { authenticate } = require('../middleware/auth');
const { authorize } = require('../middleware/rbac');
const { handleValidation } = require('../middleware/validate');
const { markAttendanceRules } = require('../validators/hrValidators');
const { ROLES } = require('../config/constants');

const router = express.Router();

router.use(authenticate);

router.get('/', attendanceController.list);
router.get('/report/monthly', attendanceController.monthlyReport);
router.post('/check-in', attendanceController.checkIn);
router.post('/check-out', attendanceController.checkOut);
router.post('/', authorize(ROLES.ADMIN, ROLES.MANAGER), markAttendanceRules, handleValidation, attendanceController.mark);
router.put('/:id', authorize(ROLES.ADMIN, ROLES.MANAGER), attendanceController.update);

module.exports = router;
