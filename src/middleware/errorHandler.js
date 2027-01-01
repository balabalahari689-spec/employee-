const config = require('../config/env');
const { AppError } = require('../utils/errors');

function notFoundHandler(req, res, next) {
  if (req.path.startsWith('/api/')) {
    return res.status(404).json({
      success: false,
      code: 'NOT_FOUND',
      message: `API endpoint not found: ${req.method} ${req.originalUrl}`,
    });
  }
  return res.status(404).sendFile('pages/404.html', { root: 'public' }, (err) => {
    if (err) {
      res.status(404).send('Page not found');
    }
  });
}

function errorHandler(err, req, res, _next) {
  let statusCode = err.statusCode || 500;
  let code = err.code || 'INTERNAL_ERROR';
  let message = err.message || 'An unexpected server error occurred.';
  let details = err.details || null;

  // Mongoose validation error
  if (err.name === 'ValidationError' && err.errors) {
    statusCode = 400;
    code = 'VALIDATION_ERROR';
    details = Object.keys(err.errors).map((field) => ({
      field,
      message: err.errors[field].message,
    }));
    message = details[0]?.message || 'Database validation failed.';
  }

  // Mongoose cast error (invalid ObjectId)
  if (err.name === 'CastError') {
    statusCode = 400;
    code = 'INVALID_ID';
    message = `Invalid identifier format for "${err.path}".`;
  }

  // Mongoose duplicate key error
  if (err.code === 11000) {
    statusCode = 409;
    code = 'DUPLICATE_KEY';
    const fields = Object.keys(err.keyPattern || {});
    message = `A record with the same ${fields.join(', ') || 'values'} already exists.`;
  }

  // SQLite unique / foreign key constraint errors
  if (err.code === 'SQLITE_CONSTRAINT_UNIQUE' || (typeof err.message === 'string' && err.message.includes('UNIQUE constraint failed'))) {
    statusCode = 409;
    code = 'DUPLICATE_RECORD';
    message = 'A record with these unique details already exists.';
  } else if (err.code === 'SQLITE_CONSTRAINT_FOREIGNKEY' || (typeof err.message === 'string' && err.message.includes('FOREIGN KEY constraint failed'))) {
    statusCode = 400;
    code = 'INVALID_REFERENCE';
    message = 'Referenced record does not exist or cannot be modified while linked records exist.';
  }

  if (statusCode >= 500 && !(err instanceof AppError)) {
    console.error('[ERROR]', req.method, req.originalUrl, err);
    if (config.isProd) {
      message = 'An internal server error occurred.';
      details = null;
    }
  }

  const payload = {
    success: false,
    code,
    message,
  };
  if (details) payload.details = details;
  if (!config.isProd && statusCode >= 500 && !(err instanceof AppError)) {
    payload.stack = err.stack;
  }

  res.status(statusCode).json(payload);
}

module.exports = {
  notFoundHandler,
  errorHandler,
};
