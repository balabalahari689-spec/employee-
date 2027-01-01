const express = require("express");
const router = express.Router();
const authController = require("../controllers/authController");
const authenticateUser = require("../middleware/authMiddleware");
const { authorizeAdmin } = require("../middleware/roleMiddleware");
const {
  validateRegister,
  validateLogin
} = require("../middleware/validationMiddleware");

// Admin-only employee login registration (cannot register admin accounts here)
router.post(
  "/register",
  authenticateUser,
  authorizeAdmin,
  validateRegister,
  authController.registerUser
);

// Public login endpoint (sets HttpOnly cookie + returns JWT token and user info)
router.post("/login", validateLogin, authController.loginUser);

// Logout clears the HttpOnly authentication cookie
router.post("/logout", authController.logoutUser);

// Get currently logged-in user's account and linked employee details
router.get("/me", authenticateUser, authController.getCurrentUser);

// Change password securely for the authenticated user
router.put("/change-password", authenticateUser, authController.changePassword);

// Update own permitted profile fields (name, phone, optional password)
router.put("/profile", authenticateUser, authController.updateOwnProfile);

module.exports = router;
