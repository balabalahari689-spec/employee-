const express = require('express');
const authController = require('../controllers/authController');
const { authenticate } = require('../middleware/auth');
const { loginLimiter, passwordResetLimiter } = require('../middleware/rateLimiter');
const { handleValidation } = require('../middleware/validate');
const { loginRules, forgotPasswordRules, resetPasswordRules, changePasswordRules } = require('../validators/authValidators');

const router = express.Router();

router.get('/csrf-token', authController.getCsrfToken);
router.post('/login', loginLimiter, loginRules, handleValidation, authController.login);
router.post('/logout', authenticate, authController.logout);
router.get('/me', authenticate, authController.me);
router.post('/forgot-password', passwordResetLimiter, forgotPasswordRules, handleValidation, authController.forgotPassword);
router.post('/reset-password', passwordResetLimiter, resetPasswordRules, handleValidation, authController.resetPassword);
router.post('/change-password', authenticate, changePasswordRules, handleValidation, authController.changePassword);

module.exports = router;
