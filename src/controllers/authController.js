const config = require('../config/env');
const authService = require('../services/authService');
const { AUTH_COOKIE_NAME } = require('../middleware/auth');
const { setCsrfCookie, CSRF_COOKIE_NAME } = require('../middleware/csrf');
const { logActivity } = require('../services/activityLogService');

function asyncHandler(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
}

const getCsrfToken = (req, res) => {
  const token = setCsrfCookie(res);
  res.json({ success: true, csrfToken: token });
};

const login = asyncHandler(async (req, res) => {
  const { email, password, rememberMe = false } = req.body;
  try {
    const result = await authService.authenticateUser({ email, password, rememberMe });

    res.cookie(AUTH_COOKIE_NAME, result.token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: config.cookieSecure,
      maxAge: result.maxAgeMs,
      path: '/',
    });
    const csrfToken = setCsrfCookie(res);

    await logActivity({
      req,
      user: result.user,
      action: 'AUTH_LOGIN',
      entityType: 'user',
      entityId: result.user.id,
      details: { rememberMe: Boolean(rememberMe) },
      status: 'success',
    });

    const redirectMap = {
      admin: '/pages/admin.html',
      manager: '/pages/manager.html',
      employee: '/pages/employee.html',
    };

    res.json({
      success: true,
      message: 'Login successful.',
      user: result.user,
      redirectUrl: redirectMap[result.user.role] || '/pages/employee.html',
      csrfToken,
    });
  } catch (err) {
    await logActivity({
      req,
      user: { email, role: 'guest' },
      action: 'AUTH_LOGIN_FAILED',
      entityType: 'user',
      details: { reason: err.message },
      status: 'failure',
    });
    throw err;
  }
});

const logout = asyncHandler(async (req, res) => {
  await logActivity({
    req,
    action: 'AUTH_LOGOUT',
    entityType: 'user',
    entityId: req.user?.id,
  });

  res.clearCookie(AUTH_COOKIE_NAME, { path: '/', httpOnly: true, sameSite: 'lax', secure: config.cookieSecure });
  res.clearCookie(CSRF_COOKIE_NAME, { path: '/', sameSite: 'lax', secure: config.cookieSecure });
  res.json({ success: true, message: 'Logged out successfully.' });
});

const me = asyncHandler(async (req, res) => {
  const profile = authService.getProfileByUserId(req.user.id);
  res.json({ success: true, user: profile });
});

const forgotPassword = asyncHandler(async (req, res) => {
  const result = authService.createPasswordResetToken(req.body.email);

  await logActivity({
    req,
    user: { id: result.userId || null, email: req.body.email, role: 'guest' },
    action: 'AUTH_FORGOT_PASSWORD',
    entityType: 'user',
    entityId: result.userId || null,
  });

  const response = {
    success: true,
    message: 'If an account with that email exists, password reset instructions have been issued.',
  };
  // In non-production dev environments, include the token so the B.Tech demo flow works without SMTP
  if (!config.isProd && result.issued) {
    response.devResetToken = result.resetToken;
    response.expiresAt = result.expiresAt;
  }
  res.json(response);
});

const resetPassword = asyncHandler(async (req, res) => {
  const result = await authService.resetPasswordWithToken(req.body.token, req.body.newPassword);
  await logActivity({
    req,
    user: { id: result.userId, email: result.email, role: 'user' },
    action: 'AUTH_RESET_PASSWORD',
    entityType: 'user',
    entityId: result.userId,
  });
  res.json({ success: true, message: 'Password has been reset successfully. You may now log in.' });
});

const changePassword = asyncHandler(async (req, res) => {
  await authService.changeUserPassword(req.user.id, req.body.currentPassword, req.body.newPassword);
  await logActivity({
    req,
    action: 'AUTH_CHANGE_PASSWORD',
    entityType: 'user',
    entityId: req.user.id,
  });
  res.json({ success: true, message: 'Password changed successfully.' });
});

module.exports = {
  getCsrfToken,
  login,
  logout,
  me,
  forgotPassword,
  resetPassword,
  changePassword,
};
