const express = require('express');
const payrollController = require('../controllers/payrollController');
const { authenticate } = require('../middleware/auth');
const { authorize } = require('../middleware/rbac');
const { handleValidation } = require('../middleware/validate');
const { payrollRules } = require('../validators/hrValidators');
const { ROLES } = require('../config/constants');

const router = express.Router();

router.use(authenticate);

router.get('/', payrollController.list);
router.get('/:id', payrollController.getById);
router.post('/', authorize(ROLES.ADMIN), payrollRules, handleValidation, payrollController.create);
router.post('/generate-bulk', authorize(ROLES.ADMIN), payrollController.generateBulk);
router.put('/:id', authorize(ROLES.ADMIN), payrollController.update);

module.exports = router;
