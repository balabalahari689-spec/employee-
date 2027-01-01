const Employee = require("../models/Employee");
const User = require("../models/User");
const Attendance = require("../models/Attendance");
const Performance = require("../models/Performance");
const { getOne } = require("../config/sqlite");
const {
  getLocalDateString,
  toAttendanceDateObject,
  calculateAttendanceStats
} = require("./attendanceService");

// Build complete dashboard metrics from BOTH MongoDB Atlas and local SQLite
async function getDashboardSummaryData() {
  const todayStr = getLocalDateString();
  const todayDate = toAttendanceDateObject(todayStr);

  // MongoDB counts
  const totalEmployees = await Employee.countDocuments();
  const activeEmployees = await Employee.countDocuments({ status: "Active" });
  const inactiveEmployees = await Employee.countDocuments({ status: "Inactive" });
  const totalUsers = await User.countDocuments();
  const totalAttendanceRecords = await Attendance.countDocuments();
  const totalPerformanceRecords = await Performance.countDocuments();

  // Today's attendance counts (Date object matches Atlas schema)
  const todayPresent = await Attendance.countDocuments({
    attendanceDate: todayDate,
    status: "Present"
  });
  const todayAbsent = await Attendance.countDocuments({
    attendanceDate: todayDate,
    status: "Absent"
  });
  const todayLeave = await Attendance.countDocuments({
    attendanceDate: todayDate,
    status: "Leave"
  });

  // SQLite counts (real local relational database)
  const deptCountRow = await getOne("SELECT COUNT(*) AS total FROM departments");
  const desigCountRow = await getOne("SELECT COUNT(*) AS total FROM designations");
  const totalDepartments = deptCountRow ? deptCountRow.total : 0;
  const totalDesignations = desigCountRow ? desigCountRow.total : 0;

  // Department-wise employee distribution using Mongoose aggregation
  const departmentDistribution = await Employee.aggregate([
    {
      $group: {
        _id: "$department",
        count: { $sum: 1 }
      }
    },
    {
      $sort: { count: -1 }
    }
  ]);

  // Overall average performance rating using Mongoose aggregation
  const avgRatingResult = await Performance.aggregate([
    {
      $group: {
        _id: null,
        averageRating: { $avg: "$rating" },
        averageCompletion: { $avg: "$completionPercentage" },
        totalReviews: { $sum: 1 }
      }
    }
  ]);

  const averageRating =
    avgRatingResult.length > 0 && avgRatingResult[0].averageRating
      ? Number(avgRatingResult[0].averageRating.toFixed(2))
      : 0;

  const averageCompletion =
    avgRatingResult.length > 0 && avgRatingResult[0].averageCompletion
      ? Number(avgRatingResult[0].averageCompletion.toFixed(2))
      : 0;

  // Overall attendance distribution for chart overview
  const allAttendances = await Attendance.find({}, "status");
  const attendanceOverview = calculateAttendanceStats(allAttendances);

  // Average performance rating per employee (top 10 for dashboard chart)
  const employeePerformanceOverview = await Performance.aggregate([
    {
      $group: {
        _id: "$employeeId",
        averageRating: { $avg: "$rating" },
        averageCompletion: { $avg: "$completionPercentage" },
        reviewCount: { $sum: 1 }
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
    {
      $unwind: "$employee"
    },
    {
      $project: {
        employeeId: "$_id",
        fullName: "$employee.fullName",
        department: "$employee.department",
        averageRating: { $round: ["$averageRating", 2] },
        averageCompletion: { $round: ["$averageCompletion", 2] },
        reviewCount: 1
      }
    },
    {
      $sort: { averageRating: -1 }
    },
    {
      $limit: 10
    }
  ]);

  return {
    date: todayStr,
    employees: {
      total: totalEmployees,
      active: activeEmployees,
      inactive: inactiveEmployees
    },
    users: {
      total: totalUsers
    },
    departments: {
      total: totalDepartments,
      designations: totalDesignations
    },
    attendance: {
      totalRecords: totalAttendanceRecords
    },
    todayAttendance: {
      present: todayPresent,
      absent: todayAbsent,
      leave: todayLeave,
      notMarked: Math.max(activeEmployees - (todayPresent + todayAbsent + todayLeave), 0)
    },
    performance: {
      totalReviews: totalPerformanceRecords,
      averageRating: averageRating,
      averageCompletion: averageCompletion
    },
    charts: {
      departmentDistribution: departmentDistribution.map(function (item) {
        return { department: item._id, count: item.count };
      }),
      attendanceOverview: attendanceOverview,
      employeePerformanceOverview: employeePerformanceOverview
    }
  };
}

module.exports = {
  getDashboardSummaryData: getDashboardSummaryData
};
