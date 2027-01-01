const dashboardService = require('../services/dashboardService');
const { getSqliteStatus } = require('../config/sqlite');
const { getMongoStatus } = require('../config/mongo');

const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

const health = (_req, res) => {
  res.json({
    success: true,
    status: 'ok',
    timestamp: new Date().toISOString(),
    databases: {
      sqlite: getSqliteStatus(),
      mongodb: getMongoStatus(),
    },
  });
};

const admin = asyncHandler(async (_req, res) => {
  const data = await dashboardService.getAdminDashboard();
  res.json({ success: true, data });
});

const manager = asyncHandler(async (req, res) => {
  const data = await dashboardService.getManagerDashboard(req.user);
  res.json({ success: true, data });
});

const employee = asyncHandler(async (req, res) => {
  const data = await dashboardService.getEmployeeDashboard(req.user);
  res.json({ success: true, data });
});

module.exports = {
  health,
  admin,
  manager,
  employee,
};
