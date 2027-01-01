const Attendance = require("../models/Attendance");
const Employee = require("../models/Employee");
const Performance = require("../models/Performance");
const { getDashboardSummaryData } = require("../services/reportService");
const {
  calculateAttendanceStats,
  getLocalDateString,
  toAttendanceDateObject,
  formatAttendanceDate
} = require("../services/attendanceService");
const { streamAttendanceCsvToResponse } = require("../utils/csvExporter");
const { readLogFile } = require("../utils/fileLogger");
const { isValidDateString } = require("../middleware/validationMiddleware");

// GET /api/reports/dashboard (Admin dashboard KPIs and chart data)
async function getDashboardReport(req, res, next) {
  try {
    const summary = await getDashboardSummaryData();
    return res.status(200).json({
      success: true,
      data: summary
    });
  } catch (error) {
    next(error);
  }
}

// Helper to build MongoDB attendance filter from query params
async function buildAttendanceFilter(query) {
  const { startDate, endDate, department, status, employeeId } = query;
  const filter = {};

  if (employeeId && employeeId.trim() !== "") {
    filter.employeeId = employeeId.trim();
  }

  if (status && (status === "Present" || status === "Absent" || status === "Leave")) {
    filter.status = status;
  }

  if (startDate || endDate) {
    filter.attendanceDate = {};
    if (startDate && isValidDateString(startDate.trim())) {
      filter.attendanceDate.$gte = toAttendanceDateObject(startDate.trim());
    }
    if (endDate && isValidDateString(endDate.trim())) {
      filter.attendanceDate.$lte = toAttendanceDateObject(endDate.trim());
    }
  }

  if (department && department.trim() !== "") {
    const employees = await Employee.find({ department: department.trim() }, "_id");
    const ids = employees.map(function (emp) {
      return emp._id;
    });
    filter.employeeId = { $in: ids };
  }

  return filter;
}

// GET /api/reports/employees
async function getEmployeeReport(req, res, next) {
  try {
    const employees = await Employee.find().sort({ fullName: 1 });
    const activeCount = employees.filter(function (emp) {
      return emp.status === "Active";
    }).length;

    return res.status(200).json({
      success: true,
      summary: {
        total: employees.length,
        active: activeCount,
        inactive: employees.length - activeCount
      },
      data: employees
    });
  } catch (error) {
    next(error);
  }
}

// GET /api/reports/attendance
async function getAttendanceReport(req, res, next) {
  try {
    const filter = await buildAttendanceFilter(req.query);
    const records = await Attendance.find(filter)
      .populate("employeeId", "employeeCode fullName department designation")
      .sort({ attendanceDate: -1 });

    const formatted = records.map(function (rec) {
      const plain = rec.toObject ? rec.toObject() : Object.assign({}, rec);
      plain.attendanceDate = formatAttendanceDate(plain.attendanceDate);
      return plain;
    });

    const stats = calculateAttendanceStats(formatted);

    return res.status(200).json({
      success: true,
      stats: stats,
      count: formatted.length,
      data: formatted
    });
  } catch (error) {
    next(error);
  }
}

// GET /api/reports/performance
async function getPerformanceReport(req, res, next) {
  try {
    const byEmployee = await Performance.aggregate([
      {
        $group: {
          _id: "$employeeId",
          averageRating: { $avg: "$rating" },
          averageCompletion: { $avg: "$completionPercentage" },
          totalReviews: { $sum: 1 }
        }
      },
      {
        $lookup: {
          from: "employees",
          localField: "_id",
          foreignField: "_id",
          as: "employee"
        }
      },
      { $unwind: "$employee" },
      {
        $project: {
          employeeId: "$_id",
          employeeCode: "$employee.employeeCode",
          fullName: "$employee.fullName",
          department: "$employee.department",
          designation: "$employee.designation",
          averageRating: { $round: ["$averageRating", 2] },
          averageCompletion: { $round: ["$averageCompletion", 2] },
          totalReviews: 1
        }
      },
      { $sort: { averageRating: -1 } }
    ]);

    const allReviews = await Performance.find()
      .populate("employeeId", "employeeCode fullName department designation")
      .populate("reviewedBy", "name email")
      .sort({ reviewDate: -1 });

    return res.status(200).json({
      success: true,
      employeeCount: byEmployee.length,
      reviewCount: allReviews.length,
      byEmployee: byEmployee,
      reviews: allReviews
    });
  } catch (error) {
    next(error);
  }
}

// GET /api/reports/export-attendance (Stream CSV report using Node.js streams)
async function exportAttendanceCsv(req, res, next) {
  try {
    const filter = await buildAttendanceFilter(req.query);
    const records = await Attendance.find(filter)
      .populate("employeeId", "employeeCode fullName department designation")
      .sort({ attendanceDate: -1 })
      .lean();

    const formatted = records.map(function (rec) {
      return Object.assign({}, rec, {
        attendanceDate: formatAttendanceDate(rec.attendanceDate)
      });
    });

    const today = getLocalDateString();
    const filename = `attendance-report-${today}.csv`;

    // Pipe Readable -> Transform -> HTTP Response (Writable)
    streamAttendanceCsvToResponse(formatted, res, filename);
  } catch (error) {
    next(error);
  }
}

// GET /api/reports/logs (Read application or error logs asynchronously using fs.promises)
async function getSystemLogs(req, res, next) {
  try {
    const type = req.query.type === "error" ? "error" : "app";
    const content = await readLogFile(type);

    return res.status(200).json({
      success: true,
      type: type,
      data: content
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getDashboardReport: getDashboardReport,
  getEmployeeReport: getEmployeeReport,
  getAttendanceReport: getAttendanceReport,
  getPerformanceReport: getPerformanceReport,
  exportAttendanceCsv: exportAttendanceCsv,
  getSystemLogs: getSystemLogs
};
