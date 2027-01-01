const express = require("express");
const router = express.Router();
const performanceController = require("../controllers/performanceController");
const authenticateUser = require("../middleware/authMiddleware");
const { authorizeAdmin } = require("../middleware/roleMiddleware");
const {
  validatePerformance,
  validateObjectIdParam
} = require("../middleware/validationMiddleware");

// All performance endpoints require authentication
router.use(authenticateUser);

// Static route MUST appear before /:id
router.get("/my-performance", performanceController.getMyPerformance);

// Admin creates and lists performance records
router.post("/", authorizeAdmin, validatePerformance, performanceController.createPerformance);
router.get("/", authorizeAdmin, performanceController.getAllPerformance);

// View single review (admin or owner)
router.get("/:id", validateObjectIdParam("id"), performanceController.getPerformanceById);

// Admin updates and deletes reviews
router.put(
  "/:id",
  authorizeAdmin,
  validateObjectIdParam("id"),
  performanceController.updatePerformance
);
router.delete(
  "/:id",
  authorizeAdmin,
  validateObjectIdParam("id"),
  performanceController.deletePerformance
);

module.exports = router;
