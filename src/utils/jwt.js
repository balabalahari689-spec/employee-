const jwt = require('jsonwebtoken');
const config = require('../config/env');

function signAccessToken(payload, expiresIn = config.jwtExpiresIn) {
  return jwt.sign(
    {
      sub: payload.userId,
      role: payload.role,
      employeeId: payload.employeeId ?? null,
      email: payload.email,
    },
    config.jwtSecret,
    { expiresIn }
  );
}

function verifyAccessToken(token) {
  return jwt.verify(token, config.jwtSecret);
}

function parseDurationMs(duration) {
  if (typeof duration === 'number') return duration;
  const match = String(duration).trim().match(/^(\d+)([smhd])$/i);
  if (!match) return 60 * 60 * 1000;
  const value = Number(match[1]);
  const unit = match[2].toLowerCase();
  const mult = { s: 1000, m: 60000, h: 3600000, d: 86400000 }[unit];
  return value * mult;
}

module.exports = {
  signAccessToken,
  verifyAccessToken,
  parseDurationMs,
};
