const express = require('express');
const employeeController = require('../controllers/employeeController');
const { authenticate } = require('../middleware/auth');
const { authorize } = require('../middleware/rbac');
const { handleValidation } = require('../middleware/validate');
const { createEmployeeRules, updateEmployeeRules } = require('../validators/employeeValidators');
const { ROLES } = require('../config/constants');

const router = express.Router();

router.use(authenticate);

router.get('/managers', authorize(ROLES.ADMIN, ROLES.MANAGER), employeeController.listManagers);
router.get('/', authorize(ROLES.ADMIN, ROLES.MANAGER, ROLES.EMPLOYEE), employeeController.list);
router.get('/:id', employeeController.getById);
router.post('/', authorize(ROLES.ADMIN), createEmployeeRules, handleValidation, employeeController.create);
router.put('/:id', authorize(ROLES.ADMIN), updateEmployeeRules, handleValidation, employeeController.update);
router.patch('/:id/deactivate', authorize(ROLES.ADMIN), employeeController.deactivate);

module.exports = router;
