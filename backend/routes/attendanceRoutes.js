const express = require("express");
const router = express.Router();
const attendanceController = require("../controllers/attendanceController");
const authenticateUser = require("../middleware/authMiddleware");
const { authorizeAdmin } = require("../middleware/roleMiddleware");
const {
  validateObjectIdParam,
  validateAttendanceUpdate
} = require("../middleware/validationMiddleware");

// All attendance endpoints require a valid JWT token
router.use(authenticateUser);

// Static routes MUST be defined before dynamic /:id routes
router.post("/mark", attendanceController.markAttendance);
router.get("/my-attendance", attendanceController.getMyAttendance);
router.get("/summary", authorizeAdmin, attendanceController.getAttendanceSummary);

// Admin manual attendance creation and listing
router.post("/", authorizeAdmin, attendanceController.createAttendanceByAdmin);
router.get("/", authorizeAdmin, attendanceController.getAllAttendance);

// View single attendance record (admin or owner)
router.get("/:id", validateObjectIdParam("id"), attendanceController.getAttendanceById);

// Admin updates attendance status or remarks
router.put(
  "/:id",
  authorizeAdmin,
  validateObjectIdParam("id"),
  validateAttendanceUpdate,
  attendanceController.updateAttendance
);

module.exports = router;
