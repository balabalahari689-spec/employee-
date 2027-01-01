const express = require("express");
const router = express.Router();
const reportController = require("../controllers/reportController");
const authenticateUser = require("../middleware/authMiddleware");
const { authorizeAdmin } = require("../middleware/roleMiddleware");

// All report endpoints are restricted to Admin users
router.use(authenticateUser);
router.use(authorizeAdmin);

router.get("/dashboard", reportController.getDashboardReport);
router.get("/employees", reportController.getEmployeeReport);
router.get("/attendance", reportController.getAttendanceReport);
router.get("/performance", reportController.getPerformanceReport);
router.get("/export-attendance", reportController.exportAttendanceCsv);
router.get("/logs", reportController.getSystemLogs);

module.exports = router;
