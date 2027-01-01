const express = require('express');
const dashboardController = require('../controllers/dashboardController');
const { authenticate } = require('../middleware/auth');
const { authorize } = require('../middleware/rbac');
const { ROLES } = require('../config/constants');

const router = express.Router();

router.use(authenticate);

router.get('/admin', authorize(ROLES.ADMIN), dashboardController.admin);
router.get('/manager', authorize(ROLES.MANAGER, ROLES.ADMIN), dashboardController.manager);
router.get('/employee', dashboardController.employee);

module.exports = router;
