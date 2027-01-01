// Allow access only to Admin users
function authorizeAdmin(req, res, next) {
  if (!req.user) {
    return res.status(401).json({
      success: false,
      message: "Authentication required."
    });
  }

  if (req.user.role !== "admin") {
    return res.status(403).json({
      success: false,
      message: "Access forbidden. Admin privileges required."
    });
  }

  next();
}

// Allow access only to Employee users
function authorizeEmployee(req, res, next) {
  if (!req.user) {
    return res.status(401).json({
      success: false,
      message: "Authentication required."
    });
  }

  if (req.user.role !== "employee") {
    return res.status(403).json({
      success: false,
      message: "Access forbidden. Employee account required."
    });
  }

  next();
}

// Generic helper to allow either Admin or Employee roles
function authorizeRoles(allowedRoles) {
  return function (req, res, next) {
    if (!req.user) {
      return res.status(401).json({
        success: false,
        message: "Authentication required."
      });
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: "Access forbidden. You do not have permission for this action."
      });
    }

    next();
  };
}

module.exports = {
  authorizeAdmin: authorizeAdmin,
  authorizeEmployee: authorizeEmployee,
  authorizeRoles: authorizeRoles
};
