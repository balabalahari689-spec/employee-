const express = require("express");
const router = express.Router();
const employeeController = require("../controllers/employeeController");
const authenticateUser = require("../middleware/authMiddleware");
const { authorizeAdmin } = require("../middleware/roleMiddleware");
const {
  validateEmployee,
  validateObjectIdParam
} = require("../middleware/validationMiddleware");

// All employee endpoints require login
router.use(authenticateUser);

// Admin only: create a new employee
router.post("/", authorizeAdmin, validateEmployee, employeeController.createEmployee);

// Admin only: view all employees (supports search, filter, sort query params)
router.get("/", authorizeAdmin, employeeController.getAllEmployees);

// Admin can view any employee; employee can view only their own record
router.get("/:id", validateObjectIdParam("id"), employeeController.getEmployeeById);

// Admin only: update employee information
router.put(
  "/:id",
  authorizeAdmin,
  validateObjectIdParam("id"),
  employeeController.updateEmployee
);

// Admin only: delete or deactivate employee (?mode=deactivate)
router.delete(
  "/:id",
  authorizeAdmin,
  validateObjectIdParam("id"),
  employeeController.deleteEmployee
);

module.exports = router;
