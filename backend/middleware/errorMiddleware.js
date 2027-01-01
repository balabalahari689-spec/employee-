const { logError } = require("../utils/fileLogger");

// Handle routes that do not match any API endpoint
function notFoundHandler(req, res, next) {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`
  });
}

// Centralized Express error-handling middleware
function errorHandler(err, req, res, next) {
  // Record the error inside backend/logs/error.log asynchronously
  logError(`${req.method} ${req.originalUrl} - ${err.message}`);
  console.error("[Error]", err.message);

  let statusCode = err.statusCode || 500;
  let message = err.message || "Internal Server Error";

  // Handle Mongoose duplicate key errors (code 11000)
  if (err.code === 11000) {
    statusCode = 409;
    const duplicateField = Object.keys(err.keyValue || {})[0] || "field";
    message = `Duplicate value entered for ${duplicateField}.`;
  }

  // Handle Mongoose validation errors
  if (err.name === "ValidationError") {
    statusCode = 400;
    const messages = Object.values(err.errors).map(function (item) {
      return item.message;
    });
    message = messages.join(", ");
  }

  // Handle invalid MongoDB ObjectId cast errors
  if (err.name === "CastError") {
    statusCode = 400;
    message = `Invalid format for field: ${err.path}`;
  }

  // Avoid leaking internal server details in production
  if (statusCode === 500 && process.env.NODE_ENV === "production") {
    message = "An unexpected server error occurred. Please try again later.";
  }

  res.status(statusCode).json({
    success: false,
    message: message
  });
}

module.exports = {
  notFoundHandler: notFoundHandler,
  errorHandler: errorHandler
};
