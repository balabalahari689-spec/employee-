const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const User = require("../models/User");
const Employee = require("../models/Employee");

// Helper to create a signed JWT token
function generateToken(user) {
  const jwtSecret = process.env.JWT_SECRET;
  if (!jwtSecret || jwtSecret === "YOUR_SECRET_KEY") {
    const error = new Error("JWT_SECRET is not configured in backend/.env");
    error.statusCode = 500;
    throw error;
  }

  return jwt.sign(
    {
      userId: user._id,
      role: user.role
    },
    jwtSecret,
    { expiresIn: "1d" }
  );
}

// Helper to attach JWT inside an HttpOnly cookie
function setAuthCookie(res, token) {
  res.cookie("sem_token", token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 24 * 60 * 60 * 1000
  });
}

// POST /api/auth/register (Employee registration only — never allows admin self-registration)
async function registerUser(req, res, next) {
  try {
    const { name, email, password, role, employeeId } = req.body;
    const normalizedEmail = email.trim().toLowerCase();

    // Block attempts to register an admin account through the public/register endpoint
    if (role && String(role).toLowerCase() === "admin") {
      return res.status(403).json({
        success: false,
        message: "Cannot register an admin account through this endpoint."
      });
    }

    // Check if an account with the same email already exists
    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: "An account with this email already exists."
      });
    }

    // Verify employeeId if provided
    let linkedEmployeeId = null;
    if (employeeId) {
      const employee = await Employee.findById(employeeId);
      if (!employee) {
        return res.status(404).json({
          success: false,
          message: "Linked employee record not found."
        });
      }
      linkedEmployeeId = employee._id;
    }

    // Hash password with bcrypt before saving to MongoDB
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password: hashedPassword,
      role: "employee",
      employeeId: linkedEmployeeId,
      isActive: true
    });

    return res.status(201).json({
      success: true,
      message: "Employee user account registered successfully.",
      data: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        employeeId: user.employeeId,
        isActive: user.isActive,
        createdAt: user.createdAt
      }
    });
  } catch (error) {
    next(error);
  }
}

// POST /api/auth/login
async function loginUser(req, res, next) {
  try {
    const { email, password } = req.body;
    const normalizedEmail = email.trim().toLowerCase();

    // Explicitly include password so we can compare it against the entered value
    const user = await User.findOne({ email: normalizedEmail }).select("+password");
    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password."
      });
    }

    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        message: "Your account is inactive. Please contact the administrator."
      });
    }

    // Compare plain-text password with stored bcrypt hash
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password."
      });
    }

    // Generate JWT token and set secure HttpOnly cookie
    const token = generateToken(user);
    setAuthCookie(res, token);

    // Fetch linked employee details only when employeeId is a valid ObjectId
    let employeeDetails = null;
    if (user.employeeId && mongoose.Types.ObjectId.isValid(user.employeeId)) {
      employeeDetails = await Employee.findById(user.employeeId);
    }

    return res.status(200).json({
      success: true,
      message: "Login successful.",
      token: token,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        employeeId: user.employeeId,
        isActive: user.isActive,
        employee: employeeDetails
      }
    });
  } catch (error) {
    next(error);
  }
}

// POST /api/auth/logout
function logoutUser(req, res) {
  res.clearCookie("sem_token", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production"
  });

  return res.status(200).json({
    success: true,
    message: "Logged out successfully."
  });
}

// GET /api/auth/me
async function getCurrentUser(req, res, next) {
  try {
    let employeeDetails = null;
    if (req.user.employeeId && mongoose.Types.ObjectId.isValid(req.user.employeeId)) {
      employeeDetails = await Employee.findById(req.user.employeeId);
    }

    return res.status(200).json({
      success: true,
      data: {
        id: req.user._id,
        name: req.user.name,
        email: req.user.email,
        role: req.user.role,
        employeeId: req.user.employeeId,
        isActive: req.user.isActive,
        createdAt: req.user.createdAt,
        employee: employeeDetails
      }
    });
  } catch (error) {
    next(error);
  }
}

// PUT /api/auth/change-password (Secure password change for logged-in users)
async function changePassword(req, res, next) {
  try {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({
        success: false,
        message: "Current password and new password are required."
      });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({
        success: false,
        message: "New password must be at least 6 characters long."
      });
    }

    const user = await User.findById(req.user._id).select("+password");
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User account not found."
      });
    }

    const isMatch = await bcrypt.compare(currentPassword, user.password);
    if (!isMatch) {
      return res.status(400).json({
        success: false,
        message: "Current password is incorrect."
      });
    }

    const salt = await bcrypt.genSalt(10);
    user.password = await bcrypt.hash(newPassword, salt);
    await user.save();

    return res.status(200).json({
      success: true,
      message: "Password changed successfully."
    });
  } catch (error) {
    next(error);
  }
}

// PUT /api/auth/profile (Update permitted own profile info)
async function updateOwnProfile(req, res, next) {
  try {
    const { name, phone, currentPassword, newPassword } = req.body;
    const user = await User.findById(req.user._id).select("+password");

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found."
      });
    }

    if (name && name.trim() !== "") {
      user.name = name.trim();
    }

    // Handle optional password update if supplied here as well
    if (newPassword) {
      if (!currentPassword) {
        return res.status(400).json({
          success: false,
          message: "Please provide your current password to set a new password."
        });
      }
      if (newPassword.length < 6) {
        return res.status(400).json({
          success: false,
          message: "New password must be at least 6 characters long."
        });
      }
      const isMatch = await bcrypt.compare(currentPassword, user.password);
      if (!isMatch) {
        return res.status(400).json({
          success: false,
          message: "Current password is incorrect."
        });
      }
      const salt = await bcrypt.genSalt(10);
      user.password = await bcrypt.hash(newPassword, salt);
    }

    await user.save();

    // Update linked employee name/phone if permitted
    let updatedEmployee = null;
    if (user.employeeId) {
      const employeeUpdates = {};
      if (name && name.trim() !== "") {
        employeeUpdates.fullName = name.trim();
      }
      if (phone && phone.trim() !== "") {
        employeeUpdates.phone = phone.trim();
      }
      if (Object.keys(employeeUpdates).length > 0) {
        updatedEmployee = await Employee.findByIdAndUpdate(
          user.employeeId,
          employeeUpdates,
          { new: true, runValidators: true }
        );
      } else {
        updatedEmployee = await Employee.findById(user.employeeId);
      }
    }

    return res.status(200).json({
      success: true,
      message: "Profile updated successfully.",
      data: {
        id: user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        employeeId: user.employeeId,
        employee: updatedEmployee
      }
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  registerUser: registerUser,
  loginUser: loginUser,
  logoutUser: logoutUser,
  getCurrentUser: getCurrentUser,
  changePassword: changePassword,
  updateOwnProfile: updateOwnProfile
};
