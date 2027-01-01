const ActivityLog = require('../models/ActivityLog');
const { isMongoReady, ensureMongoConnected } = require('../config/mongo');

/**
 * Persists a user activity log entry to MongoDB `activity_logs`.
 * Non-blocking when MongoDB is not connected so SQLite-only flows never break.
 */
async function logActivity({
  req = null,
  user = null,
  action,
  entityType = 'system',
  entityId = null,
  details = {},
  status = 'success',
}) {
  if (!isMongoReady()) return null;

  const actor = user || req?.user || null;
  try {
    return await ActivityLog.create({
      userId: actor?.id ?? null,
      userEmail: actor?.email || 'anonymous',
      role: actor?.role || 'guest',
      action,
      entityType,
      entityId: entityId !== null && entityId !== undefined ? String(entityId) : null,
      details,
      ipAddress: req?.ip || req?.socket?.remoteAddress || '',
      userAgent: req?.get ? String(req.get('User-Agent') || '').slice(0, 300) : '',
      status,
    });
  } catch (err) {
    console.warn('[ActivityLog] Failed to persist log:', err.message);
    return null;
  }
}

async function listActivityLogs({ limit = 50, action, role, userId } = {}) {
  ensureMongoConnected();
  const filter = {};
  if (action) filter.action = new RegExp(String(action).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
  if (role) filter.role = role;
  if (userId) filter.userId = Number(userId);

  const safeLimit = Math.min(200, Math.max(1, Number(limit) || 50));
  return ActivityLog.find(filter).sort({ createdAt: -1 }).limit(safeLimit).lean();
}

module.exports = {
  logActivity,
  listActivityLogs,
};
