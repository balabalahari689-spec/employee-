const { validationResult } = require('express-validator');
const { ValidationError } = require('../utils/errors');

function handleValidation(req, res, next) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    const details = errors.array().map((e) => ({
      field: e.path || e.param,
      message: e.msg,
    }));
    return next(new ValidationError(details[0].message, details));
  }
  return next();
}

module.exports = { handleValidation };
