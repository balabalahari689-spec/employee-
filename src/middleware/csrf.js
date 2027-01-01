const crypto = require('crypto');
const config = require('../config/env');
const { ForbiddenError } = require('../utils/errors');

const CSRF_COOKIE_NAME = 'csrf_token';
const CSRF_HEADER_NAME = 'x-csrf-token';
const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

// Public auth endpoints that bootstrap a session before a CSRF token may exist
const EXEMPT_PATHS = new Set([
  '/api/auth/login',
  '/api/auth/forgot-password',
  '/api/auth/reset-password',
  '/api/auth/csrf-token',
]);

function generateCsrfToken() {
  return crypto.randomBytes(32).toString('hex');
}

function setCsrfCookie(res, token = generateCsrfToken()) {
  res.cookie(CSRF_COOKIE_NAME, token, {
    httpOnly: false, // readable by frontend JS for double-submit header
    sameSite: 'lax',
    secure: config.cookieSecure,
    path: '/',
  });
  return token;
}

function ensureCsrfCookie(req, res, next) {
  if (!req.cookies || !req.cookies[CSRF_COOKIE_NAME]) {
    const token = setCsrfCookie(res);
    req.csrfToken = token;
  } else {
    req.csrfToken = req.cookies[CSRF_COOKIE_NAME];
  }
  next();
}

function verifyCsrf(req, res, next) {
  if (SAFE_METHODS.has(req.method)) return next();
  const fullPath = `${req.baseUrl || ''}${req.path || ''}`.split('?')[0];
  if (!fullPath.startsWith('/api/')) return next();
  if (EXEMPT_PATHS.has(fullPath)) return next();

  const cookieToken = req.cookies?.[CSRF_COOKIE_NAME];
  const headerToken = req.get(CSRF_HEADER_NAME);

  if (!cookieToken || !headerToken || typeof cookieToken !== 'string' || typeof headerToken !== 'string') {
    return next(new ForbiddenError('Invalid or missing CSRF token'));
  }

  const a = Buffer.from(cookieToken, 'utf8');
  const b = Buffer.from(headerToken, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return next(new ForbiddenError('CSRF token mismatch'));
  }

  return next();
}

module.exports = {
  CSRF_COOKIE_NAME,
  CSRF_HEADER_NAME,
  generateCsrfToken,
  setCsrfCookie,
  ensureCsrfCookie,
  verifyCsrf,
};
