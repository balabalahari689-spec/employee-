const mongoose = require("mongoose");

// Schema for daily employee attendance records
// Explicitly bind to the existing singular "attendance" collection in Atlas
const attendanceSchema = new mongoose.Schema(
  {
    employeeId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Employee",
      required: [true, "Employee ID is required"]
    },
    // Stored as UTC midnight Date representing the local calendar day
    // (matches existing MongoDB Atlas records, e.g. 2026-12-31T00:00:00.000Z)
    attendanceDate: {
      type: Date,
      required: [true, "Attendance date is required"]
    },
    checkInTime: {
      type: String,
      default: ""
    },
    status: {
      type: String,
      enum: ["Present", "Absent", "Leave"],
      default: "Present"
    },
    remarks: {
      type: String,
      default: "",
      trim: true
    },
    createdAt: {
      type: Date,
      default: Date.now
    }
  },
  {
    collection: "attendance"
  }
);

// Prevent duplicate attendance entries for the same employee on the same date
attendanceSchema.index({ employeeId: 1, attendanceDate: 1 }, { unique: true });

module.exports = mongoose.model("Attendance", attendanceSchema);
