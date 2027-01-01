const express = require("express");
const router = express.Router();
const departmentController = require("../controllers/departmentController");
const authenticateUser = require("../middleware/authMiddleware");
const { authorizeAdmin } = require("../middleware/roleMiddleware");

// Attach authenticateUser per route so unknown /api/* routes still reach 404 handler

// Departments (SQLite)
router.post(
  "/departments",
  authenticateUser,
  authorizeAdmin,
  departmentController.createDepartment
);
router.get("/departments", authenticateUser, departmentController.getAllDepartments);
router.put(
  "/departments/:id",
  authenticateUser,
  authorizeAdmin,
  departmentController.updateDepartment
);
router.delete(
  "/departments/:id",
  authenticateUser,
  authorizeAdmin,
  departmentController.deleteDepartment
);

// Designations (SQLite, joined with departments)
router.post(
  "/designations",
  authenticateUser,
  authorizeAdmin,
  departmentController.createDesignation
);
router.get("/designations", authenticateUser, departmentController.getAllDesignations);
router.put(
  "/designations/:id",
  authenticateUser,
  authorizeAdmin,
  departmentController.updateDesignation
);
router.delete(
  "/designations/:id",
  authenticateUser,
  authorizeAdmin,
  departmentController.deleteDesignation
);

module.exports = router;
