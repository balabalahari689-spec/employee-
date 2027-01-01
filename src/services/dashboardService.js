const { getDb } = require('../config/sqlite');
const { isMongoReady, getMongoStatus } = require('../config/mongo');
const Goal = require('../models/Goal');
const KpiLog = require('../models/KpiLog');
const PerformanceReview = require('../models/PerformanceReview');
const { todayISO, currentMonthISO } = require('../utils/dates');
const { getEmployeeAttendanceRate } = require('./attendanceService');
const { getProfileByUserId } = require('./authService');
const { getManagedEmployeeIds } = require('../middleware/rbac');

function round2(n) {
  return Math.round((Number(n) || 0) * 100) / 100;
}

async function getAdminDashboard() {
  const db = getDb();
  const today = todayISO();

  const totalEmployees = db.prepare('SELECT COUNT(*) AS c FROM employees').get().c;
  const activeEmployees = db.prepare("SELECT COUNT(*) AS c FROM employees WHERE status = 'active'").get().c;
  const totalDepartments = db.prepare('SELECT COUNT(*) AS c FROM departments').get().c;

  const todayPresent = db
    .prepare("SELECT COUNT(*) AS c FROM attendance WHERE date = ? AND status IN ('present', 'late', 'half_day')")
    .get(today).c;
  const todayAbsent = db
    .prepare("SELECT COUNT(*) AS c FROM attendance WHERE date = ? AND status = 'absent'")
    .get(today).c;
  const pendingLeaves = db
    .prepare("SELECT COUNT(*) AS c FROM leave_requests WHERE status = 'pending'")
    .get().c;

  const departmentDistribution = db
    .prepare(
      `SELECT d.name, COUNT(e.id) AS count
       FROM departments d
       LEFT JOIN employees e ON e.department_id = d.id AND e.status != 'terminated'
       GROUP BY d.id
       ORDER BY count DESC`
    )
    .all();

  const attendanceTrend = db
    .prepare(
      `SELECT date,
              SUM(CASE WHEN status IN ('present', 'late') THEN 1 ELSE 0 END) AS present,
              SUM(CASE WHEN status = 'absent' THEN 1 ELSE 0 END) AS absent,
              SUM(CASE WHEN status = 'half_day' THEN 1 ELSE 0 END) AS halfDay,
              SUM(CASE WHEN status = 'on_leave' THEN 1 ELSE 0 END) AS onLeave
       FROM attendance
       WHERE date >= date('now', '-13 days')
       GROUP BY date
       ORDER BY date ASC`
    )
    .all();

  const leaveStatusBreakdown = db
    .prepare('SELECT status, COUNT(*) AS count FROM leave_requests GROUP BY status')
    .all();

  let averagePerformanceScore = null;
  let ratingDistribution = [];
  let topPerformers = [];
  if (isMongoReady()) {
    const reviews = await PerformanceReview.find().sort({ finalScore: -1 }).lean();
    if (reviews.length > 0) {
      averagePerformanceScore = round2(
        reviews.reduce((acc, r) => acc + r.finalScore, 0) / reviews.length
      );
      const counts = {};
      for (const r of reviews) {
        counts[r.rating] = (counts[r.rating] || 0) + 1;
      }
      ratingDistribution = Object.entries(counts).map(([rating, count]) => ({ rating, count }));
      topPerformers = reviews.slice(0, 5).map((r) => ({
        employeeId: r.employeeId,
        employeeName: r.employeeName,
        departmentName: r.departmentName,
        period: r.period,
        finalScore: r.finalScore,
        rating: r.rating,
      }));
    }
  }

  return {
    today,
    mongoStatus: getMongoStatus(),
    kpis: {
      totalEmployees,
      activeEmployees,
      totalDepartments,
      todayPresent,
      todayAbsent,
      pendingLeaves,
      averagePerformanceScore,
    },
    charts: {
      departmentDistribution,
      attendanceTrend,
      leaveStatusBreakdown,
      ratingDistribution,
    },
    topPerformers,
  };
}

async function getManagerDashboard(user) {
  const db = getDb();
  const today = todayISO();
  const teamIds = user.employeeId ? getManagedEmployeeIds(user.employeeId) : [];

  const totalTeamMembers = teamIds.length;
  let teamPresentToday = 0;
  let teamAbsentToday = 0;
  let pendingLeaves = 0;
  let teamAttendanceSummary = [];

  if (teamIds.length > 0) {
    const placeholders = teamIds.map(() => '?').join(',');
    teamPresentToday = db
      .prepare(
        `SELECT COUNT(*) AS c FROM attendance
         WHERE date = ? AND employee_id IN (${placeholders}) AND status IN ('present', 'late', 'half_day')`
      )
      .get(today, ...teamIds).c;

    teamAbsentToday = db
      .prepare(
        `SELECT COUNT(*) AS c FROM attendance
         WHERE date = ? AND employee_id IN (${placeholders}) AND status = 'absent'`
      )
      .get(today, ...teamIds).c;

    pendingLeaves = db
      .prepare(`SELECT COUNT(*) AS c FROM leave_requests WHERE status = 'pending' AND employee_id IN (${placeholders})`)
      .get(...teamIds).c;

    teamAttendanceSummary = db
      .prepare(
        `SELECT e.id AS employeeId, e.first_name || ' ' || e.last_name AS employeeName,
                e.designation, e.status,
                a.status AS todayStatus, a.check_in AS checkIn, a.check_out AS checkOut
         FROM employees e
         LEFT JOIN attendance a ON a.employee_id = e.id AND a.date = ?
         WHERE e.id IN (${placeholders})
         ORDER BY e.first_name ASC`
      )
      .all(today, ...teamIds);
  }

  let assignedGoals = 0;
  let completedGoals = 0;
  let avgKpiProgress = null;
  let avgTeamScore = null;
  let teamScores = [];
  let goalStatusBreakdown = [];

  if (isMongoReady() && teamIds.length > 0) {
    const [goals, kpis, reviews] = await Promise.all([
      Goal.find({ employeeId: { $in: teamIds } }).lean(),
      KpiLog.find({ employeeId: { $in: teamIds } }).lean(),
      PerformanceReview.find({ employeeId: { $in: teamIds } }).sort({ reviewedAt: -1 }).lean(),
    ]);

    assignedGoals = goals.length;
    completedGoals = goals.filter((g) => g.status === 'completed').length;

    const statusMap = {};
    for (const g of goals) statusMap[g.status] = (statusMap[g.status] || 0) + 1;
    goalStatusBreakdown = Object.entries(statusMap).map(([status, count]) => ({ status, count }));

    if (kpis.length > 0) {
      avgKpiProgress = round2(kpis.reduce((a, k) => a + (k.achievementScore || 0), 0) / kpis.length);
    }

    if (reviews.length > 0) {
      // Latest review per employee
      const latestMap = new Map();
      for (const r of reviews) {
        if (!latestMap.has(r.employeeId)) latestMap.set(r.employeeId, r);
      }
      teamScores = Array.from(latestMap.values()).map((r) => ({
        employeeId: r.employeeId,
        employeeName: r.employeeName,
        period: r.period,
        finalScore: r.finalScore,
        rating: r.rating,
      }));
      avgTeamScore = round2(teamScores.reduce((a, r) => a + r.finalScore, 0) / teamScores.length);
    }
  }

  return {
    today,
    mongoStatus: getMongoStatus(),
    kpis: {
      totalTeamMembers,
      teamPresentToday,
      teamAbsentToday,
      pendingLeaves,
      assignedGoals,
      completedGoals,
      avgKpiProgress,
      avgTeamScore,
    },
    teamAttendanceSummary,
    charts: {
      goalStatusBreakdown,
      teamScores,
    },
  };
}

async function getEmployeeDashboard(user) {
  const db = getDb();
  const profile = getProfileByUserId(user.id);
  const employeeId = profile.employeeId;
  const month = currentMonthISO();
  const today = todayISO();

  const attendanceMonth = employeeId ? getEmployeeAttendanceRate(employeeId, month) : { presentDays: 0, totalDays: 0, rate: 0 };
  const todayAttendance = employeeId
    ? db.prepare('SELECT status, check_in AS checkIn, check_out AS checkOut, work_hours AS workHours FROM attendance WHERE employee_id = ? AND date = ?').get(employeeId, today)
    : null;

  const pendingLeaves = employeeId
    ? db.prepare("SELECT COUNT(*) AS c FROM leave_requests WHERE employee_id = ? AND status = 'pending'").get(employeeId).c
    : 0;

  const latestPayroll = employeeId
    ? db.prepare('SELECT pay_period AS payPeriod, net_salary AS netSalary, status FROM payroll WHERE employee_id = ? ORDER BY pay_period DESC LIMIT 1').get(employeeId)
    : null;

  let assignedGoals = [];
  let avgKpiProgress = null;
  let kpis = [];
  let latestReview = null;

  if (isMongoReady() && employeeId) {
    const [goalDocs, kpiDocs, reviewDoc] = await Promise.all([
      Goal.find({ employeeId }).sort({ dueDate: 1 }).limit(10).lean(),
      KpiLog.find({ employeeId }).sort({ recordedDate: -1 }).limit(8).lean(),
      PerformanceReview.findOne({ employeeId }).sort({ reviewedAt: -1 }).lean(),
    ]);

    assignedGoals = goalDocs;
    kpis = kpiDocs;
    if (kpiDocs.length > 0) {
      avgKpiProgress = round2(kpiDocs.reduce((a, k) => a + (k.achievementScore || 0), 0) / kpiDocs.length);
    }
    latestReview = reviewDoc;
  }

  return {
    today,
    month,
    mongoStatus: getMongoStatus(),
    profile,
    todayAttendance: todayAttendance || null,
    kpis: {
      attendanceRate: attendanceMonth.rate,
      presentDays: attendanceMonth.presentDays,
      totalDays: attendanceMonth.totalDays,
      leaveBalance: profile.leaveBalance,
      pendingLeaves,
      assignedGoalsCount: assignedGoals.length,
      avgKpiProgress,
      latestScore: latestReview?.finalScore ?? null,
      latestRating: latestReview?.rating ?? 'Not Reviewed Yet',
      latestNetSalary: latestPayroll?.netSalary ?? null,
      latestPayPeriod: latestPayroll?.payPeriod ?? null,
    },
    goals: assignedGoals,
    recentKpis: kpis,
    latestReview,
  };
}

module.exports = {
  getAdminDashboard,
  getManagerDashboard,
  getEmployeeDashboard,
};
