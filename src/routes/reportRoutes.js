const express = require('express');
const reportController = require('../controllers/reportController');
const { authenticate } = require('../middleware/auth');
const { authorize } = require('../middleware/rbac');
const { ROLES } = require('../config/constants');

const router = express.Router();

router.use(authenticate);

router.get('/employees', authorize(ROLES.ADMIN, ROLES.MANAGER), reportController.employeesReport);
router.get('/attendance', authorize(ROLES.ADMIN, ROLES.MANAGER), reportController.attendanceReport);
router.get('/leave', authorize(ROLES.ADMIN, ROLES.MANAGER), reportController.leaveReport);
router.get('/payroll', authorize(ROLES.ADMIN), reportController.payrollReport);
router.get('/performance', authorize(ROLES.ADMIN, ROLES.MANAGER), reportController.performanceReport);

module.exports = router;
