const mongoose = require("mongoose");

// Simple email format validation helper
function isValidEmail(email) {
  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailPattern.test(email);
}

// Validate YYYY-MM-DD date string format
function isValidDateString(dateStr) {
  const datePattern = /^\d{4}-\d{2}-\d{2}$/;
  return datePattern.test(dateStr);
}

// Validate MongoDB ObjectId route parameter
function validateObjectIdParam(paramName) {
  return function (req, res, next) {
    const id = req.params[paramName];
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: `Invalid ${paramName} format.`
      });
    }
    next();
  };
}

// Validate registration request body
function validateRegister(req, res, next) {
  const { name, email, password, role } = req.body;

  if (!name || !email || !password) {
    return res.status(400).json({
      success: false,
      message: "Name, email, and password are required."
    });
  }

  if (!isValidEmail(email)) {
    return res.status(400).json({
      success: false,
      message: "Please provide a valid email address."
    });
  }

  if (password.length < 6) {
    return res.status(400).json({
      success: false,
      message: "Password must be at least 6 characters long."
    });
  }

  if (role && role !== "admin" && role !== "employee") {
    return res.status(400).json({
      success: false,
      message: "Role must be either 'admin' or 'employee'."
    });
  }

  next();
}

// Validate login request body
function validateLogin(req, res, next) {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({
      success: false,
      message: "Email and password are required."
    });
  }

  if (!isValidEmail(email)) {
    return res.status(400).json({
      success: false,
      message: "Please provide a valid email address."
    });
  }

  next();
}

// Validate employee creation payload
function validateEmployee(req, res, next) {
  const {
    employeeCode,
    fullName,
    email,
    phone,
    department,
    designation,
    joiningDate,
    salary,
    createLogin,
    password
  } = req.body;

  if (
    !employeeCode ||
    !fullName ||
    !email ||
    !phone ||
    !department ||
    !designation ||
    !joiningDate ||
    salary === undefined ||
    salary === ""
  ) {
    return res.status(400).json({
      success: false,
      message: "All required employee fields must be provided."
    });
  }

  if (!isValidEmail(email)) {
    return res.status(400).json({
      success: false,
      message: "Please provide a valid employee email address."
    });
  }

  if (isNaN(Number(salary)) || Number(salary) < 0) {
    return res.status(400).json({
      success: false,
      message: "Salary must be a non-negative number."
    });
  }

  if (createLogin && (!password || password.length < 6)) {
    return res.status(400).json({
      success: false,
      message: "Login password must be at least 6 characters when creating an employee account."
    });
  }

  next();
}

// Validate performance review payload
function validatePerformance(req, res, next) {
  const { employeeId, taskName, completionPercentage, rating } = req.body;

  if (!employeeId || !taskName || completionPercentage === undefined || rating === undefined) {
    return res.status(400).json({
      success: false,
      message: "Employee, task name, completion percentage, and rating are required."
    });
  }

  if (!mongoose.Types.ObjectId.isValid(employeeId)) {
    return res.status(400).json({
      success: false,
      message: "Invalid employeeId format."
    });
  }

  const completionNum = Number(completionPercentage);
  if (isNaN(completionNum) || completionNum < 0 || completionNum > 100) {
    return res.status(400).json({
      success: false,
      message: "Completion percentage must be between 0 and 100."
    });
  }

  const ratingNum = Number(rating);
  if (isNaN(ratingNum) || ratingNum < 1 || ratingNum > 5) {
    return res.status(400).json({
      success: false,
      message: "Rating must be between 1 and 5."
    });
  }

  next();
}

// Validate attendance update payload
function validateAttendanceUpdate(req, res, next) {
  const { status } = req.body;
  const allowedStatuses = ["Present", "Absent", "Leave"];

  if (status && !allowedStatuses.includes(status)) {
    return res.status(400).json({
      success: false,
      message: "Attendance status must be Present, Absent, or Leave."
    });
  }

  next();
}

// Remove keys starting with "$" or containing "." to prevent NoSQL operator injection
function stripDangerousKeys(obj) {
  if (!obj || typeof obj !== "object") {
    return;
  }

  const keys = Object.keys(obj);
  for (let i = 0; i < keys.length; i++) {
    const key = keys[i];
    if (key.startsWith("$") || key.includes(".")) {
      delete obj[key];
    } else if (typeof obj[key] === "object") {
      stripDangerousKeys(obj[key]);
    }
  }
}

// Express middleware to sanitize request body and query parameters
function sanitizeRequest(req, res, next) {
  stripDangerousKeys(req.body);
  stripDangerousKeys(req.query);
  stripDangerousKeys(req.params);
  next();
}

module.exports = {
  isValidEmail: isValidEmail,
  isValidDateString: isValidDateString,
  validateObjectIdParam: validateObjectIdParam,
  validateRegister: validateRegister,
  validateLogin: validateLogin,
  validateEmployee: validateEmployee,
  validatePerformance: validatePerformance,
  validateAttendanceUpdate: validateAttendanceUpdate,
  sanitizeRequest: sanitizeRequest
};
