const Attendance = require("../models/Attendance");
const Employee = require("../models/Employee");
const {
  getLocalDateString,
  toAttendanceDateObject,
  formatAttendanceDate,
  getLocalTimeString,
  calculateAttendanceStats
} = require("../services/attendanceService");
const { isValidDateString } = require("../middleware/validationMiddleware");

// Convert a Mongoose Attendance document (or lean object) into clean API JSON
function serializeAttendance(record) {
  const plain = record.toObject ? record.toObject() : Object.assign({}, record);
  plain.attendanceDate = formatAttendanceDate(plain.attendanceDate);
  return plain;
}

// POST /api/attendance/mark (Employee marks their own attendance for today)
async function markAttendance(req, res, next) {
  try {
    // Always get employee ID from the authenticated JWT user, never from req.body
    const employeeId = req.user.employeeId;

    if (!employeeId) {
      return res.status(400).json({
        success: false,
        message: "No employee profile is linked to this user account."
      });
    }

    const employee = await Employee.findById(employeeId);
    if (!employee) {
      return res.status(404).json({
        success: false,
        message: "Employee record not found."
      });
    }

    if (employee.status !== "Active") {
      return res.status(403).json({
        success: false,
        message: "Inactive employees cannot mark attendance."
      });
    }

    const todayStr = getLocalDateString();
    const todayDate = toAttendanceDateObject(todayStr);
    const checkInTime = getLocalTimeString();

    const existingAttendance = await Attendance.findOne({
      employeeId: employeeId,
      attendanceDate: todayDate
    });

    if (existingAttendance) {
      return res.status(409).json({
        success: false,
        message: `Attendance already marked for today (${todayStr}).`,
        data: serializeAttendance(existingAttendance)
      });
    }

    const requestedStatus = req.body.status === "Leave" ? "Leave" : "Present";
    const remarks = req.body.remarks ? req.body.remarks.trim() : "";

    const attendance = await Attendance.create({
      employeeId: employeeId,
      attendanceDate: todayDate,
      checkInTime: requestedStatus === "Present" ? checkInTime : "",
      status: requestedStatus,
      remarks: remarks
    });

    return res.status(201).json({
      success: true,
      message: `Attendance marked as ${requestedStatus} for ${todayStr}.`,
      data: serializeAttendance(attendance)
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "Attendance already marked for today."
      });
    }
    next(error);
  }
}

// POST /api/attendance (Admin records attendance manually for any employee)
async function createAttendanceByAdmin(req, res, next) {
  try {
    const { employeeId, attendanceDate, status, remarks, checkInTime } = req.body;

    if (!employeeId || !attendanceDate || !status) {
      return res.status(400).json({
        success: false,
        message: "employeeId, attendanceDate, and status are required."
      });
    }

    if (!isValidDateString(attendanceDate)) {
      return res.status(400).json({
        success: false,
        message: "attendanceDate must be in YYYY-MM-DD format."
      });
    }

    const dateObj = toAttendanceDateObject(attendanceDate);
    const employee = await Employee.findById(employeeId);
    if (!employee) {
      return res.status(404).json({
        success: false,
        message: "Employee not found."
      });
    }

    const existing = await Attendance.findOne({
      employeeId: employeeId,
      attendanceDate: dateObj
    });

    if (existing) {
      return res.status(409).json({
        success: false,
        message: "Attendance record already exists for this employee on that date."
      });
    }

    const attendance = await Attendance.create({
      employeeId: employeeId,
      attendanceDate: dateObj,
      checkInTime: status === "Present" ? checkInTime || getLocalTimeString() : "",
      status: status,
      remarks: remarks ? remarks.trim() : ""
    });

    const populated = await Attendance.findById(attendance._id).populate(
      "employeeId",
      "employeeCode fullName department designation"
    );

    return res.status(201).json({
      success: true,
      message: "Attendance record added successfully.",
      data: serializeAttendance(populated)
    });
  } catch (error) {
    next(error);
  }
}

// GET /api/attendance (Admin views all attendance records with filters)
async function getAllAttendance(req, res, next) {
  try {
    const { employeeId, department, date, startDate, endDate, status, order } = req.query;

    const filter = {};

    if (employeeId && employeeId.trim() !== "") {
      filter.employeeId = employeeId.trim();
    }

    if (status && (status === "Present" || status === "Absent" || status === "Leave")) {
      filter.status = status;
    }

    if (date && date.trim() !== "") {
      if (!isValidDateString(date.trim())) {
        return res.status(400).json({
          success: false,
          message: "Date filter must use YYYY-MM-DD format."
        });
      }
      filter.attendanceDate = toAttendanceDateObject(date.trim());
    } else if (startDate || endDate) {
      filter.attendanceDate = {};
      if (startDate && isValidDateString(startDate.trim())) {
        filter.attendanceDate.$gte = toAttendanceDateObject(startDate.trim());
      }
      if (endDate && isValidDateString(endDate.trim())) {
        filter.attendanceDate.$lte = toAttendanceDateObject(endDate.trim());
      }
    }

    if (department && department.trim() !== "") {
      const deptEmployees = await Employee.find({ department: department.trim() }, "_id");
      const deptEmployeeIds = deptEmployees.map(function (emp) {
        return emp._id;
      });

      if (filter.employeeId) {
        const matchesDept = deptEmployeeIds.some(function (id) {
          return id.toString() === filter.employeeId.toString();
        });
        if (!matchesDept) {
          return res.status(200).json({ success: true, count: 0, data: [] });
        }
      } else {
        filter.employeeId = { $in: deptEmployeeIds };
      }
    }

    const sortDirection = order === "asc" ? 1 : -1;
    const records = await Attendance.find(filter)
      .populate("employeeId", "employeeCode fullName department designation status")
      .sort({ attendanceDate: sortDirection, createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: records.length,
      data: records.map(serializeAttendance)
    });
  } catch (error) {
    next(error);
  }
}

// GET /api/attendance/my-attendance (Logged-in employee views own history & percentage)
async function getMyAttendance(req, res, next) {
  try {
    const employeeId = req.user.employeeId;
    if (!employeeId) {
      return res.status(400).json({
        success: false,
        message: "No employee profile is linked to this user account."
      });
    }

    const todayStr = getLocalDateString();
    const records = await Attendance.find({ employeeId: employeeId }).sort({
      attendanceDate: -1
    });

    const formattedRecords = records.map(serializeAttendance);
    const stats = calculateAttendanceStats(formattedRecords);
    const todayRecord = formattedRecords.find(function (record) {
      return record.attendanceDate === todayStr;
    });

    return res.status(200).json({
      success: true,
      today: todayStr,
      markedToday: Boolean(todayRecord),
      todayRecord: todayRecord || null,
      stats: stats,
      data: formattedRecords
    });
  } catch (error) {
    next(error);
  }
}

// GET /api/attendance/summary (Admin daily attendance summary)
async function getAttendanceSummary(req, res, next) {
  try {
    const targetDateStr = req.query.date ? req.query.date.trim() : getLocalDateString();

    if (!isValidDateString(targetDateStr)) {
      return res.status(400).json({
        success: false,
        message: "Date must be in YYYY-MM-DD format."
      });
    }

    const targetDateObj = toAttendanceDateObject(targetDateStr);
    const activeEmployees = await Employee.countDocuments({ status: "Active" });
    const recordsForDate = await Attendance.find({ attendanceDate: targetDateObj });
    const stats = calculateAttendanceStats(recordsForDate);

    return res.status(200).json({
      success: true,
      date: targetDateStr,
      summary: {
        activeEmployees: activeEmployees,
        present: stats.presentDays,
        absent: stats.absentDays,
        leave: stats.leaveDays,
        totalMarked: stats.totalRecords,
        notMarked: Math.max(activeEmployees - stats.totalRecords, 0)
      }
    });
  } catch (error) {
    next(error);
  }
}

// GET /api/attendance/:id
async function getAttendanceById(req, res, next) {
  try {
    const record = await Attendance.findById(req.params.id).populate(
      "employeeId",
      "employeeCode fullName department designation"
    );

    if (!record) {
      return res.status(404).json({
        success: false,
        message: "Attendance record not found."
      });
    }

    if (
      req.user.role !== "admin" &&
      (!req.user.employeeId ||
        record.employeeId._id.toString() !== req.user.employeeId.toString())
    ) {
      return res.status(403).json({
        success: false,
        message: "Access forbidden. You cannot view another employee's attendance."
      });
    }

    return res.status(200).json({
      success: true,
      data: serializeAttendance(record)
    });
  } catch (error) {
    next(error);
  }
}

// PUT /api/attendance/:id (Admin updates an attendance record)
async function updateAttendance(req, res, next) {
  try {
    const { status, remarks, checkInTime } = req.body;
    const updates = {};

    if (status !== undefined) {
      updates.status = status;
      if (status !== "Present") {
        updates.checkInTime = "";
      }
    }

    if (remarks !== undefined) {
      updates.remarks = remarks.trim();
    }

    if (checkInTime !== undefined) {
      updates.checkInTime = checkInTime.trim();
    }

    const updatedRecord = await Attendance.findByIdAndUpdate(req.params.id, updates, {
      new: true,
      runValidators: true
    }).populate("employeeId", "employeeCode fullName department designation");

    if (!updatedRecord) {
      return res.status(404).json({
        success: false,
        message: "Attendance record not found."
      });
    }

    return res.status(200).json({
      success: true,
      message: "Attendance record updated successfully.",
      data: serializeAttendance(updatedRecord)
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  markAttendance: markAttendance,
  createAttendanceByAdmin: createAttendanceByAdmin,
  getAllAttendance: getAllAttendance,
  getMyAttendance: getMyAttendance,
  getAttendanceSummary: getAttendanceSummary,
  getAttendanceById: getAttendanceById,
  updateAttendance: updateAttendance
};
