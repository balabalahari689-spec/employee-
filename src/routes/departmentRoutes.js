const express = require('express');
const departmentController = require('../controllers/departmentController');
const { authenticate } = require('../middleware/auth');
const { authorize } = require('../middleware/rbac');
const { handleValidation } = require('../middleware/validate');
const { departmentRules } = require('../validators/employeeValidators');
const { ROLES } = require('../config/constants');

const router = express.Router();

router.use(authenticate);

router.get('/', departmentController.list);
router.get('/:id', departmentController.getById);
router.post('/', authorize(ROLES.ADMIN), departmentRules, handleValidation, departmentController.create);
router.put('/:id', authorize(ROLES.ADMIN), departmentRules, handleValidation, departmentController.update);
router.delete('/:id', authorize(ROLES.ADMIN), departmentController.remove);

module.exports = router;
