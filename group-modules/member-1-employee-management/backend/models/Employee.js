const mongoose = require("mongoose");

// Schema for storing main employee records in MongoDB
const employeeSchema = new mongoose.Schema({
  employeeCode: {
    type: String,
    required: [true, "Employee code is required"],
    unique: true,
    uppercase: true,
    trim: true
  },
  fullName: {
    type: String,
    required: [true, "Full name is required"],
    trim: true
  },
  email: {
    type: String,
    required: [true, "Email is required"],
    unique: true,
    lowercase: true,
    trim: true
  },
  phone: {
    type: String,
    required: [true, "Phone number is required"],
    trim: true
  },
  department: {
    type: String,
    required: [true, "Department is required"],
    trim: true
  },
  designation: {
    type: String,
    required: [true, "Designation is required"],
    trim: true
  },
  joiningDate: {
    type: Date,
    required: [true, "Joining date is required"]
  },
  salary: {
    type: Number,
    required: [true, "Salary is required"],
    min: [0, "Salary cannot be negative"]
  },
  status: {
    type: String,
    enum: ["Active", "Inactive"],
    default: "Active"
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

module.exports = mongoose.model("Employee", employeeSchema);
