const bcrypt = require("bcryptjs");
const mongoose = require("mongoose");
const User = require("../models/User");
const Employee = require("../models/Employee");

// GET /api/users (Admin views all user accounts without password hashes)
async function getAllUsers(req, res, next) {
  try {
    const users = await User.find()
      .select("-password")
      .populate("employeeId", "employeeCode fullName department designation status")
      .sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      count: users.length,
      data: users
    });
  } catch (error) {
    next(error);
  }
}

// POST /api/users (Admin creates a new employee or admin login account)
async function createUser(req, res, next) {
  try {
    const { name, email, password, role, employeeId, isActive } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({
        success: false,
        message: "Name, email, and password are required."
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        success: false,
        message: "Password must be at least 6 characters long."
      });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const existing = await User.findOne({ email: normalizedEmail });
    if (existing) {
      return res.status(409).json({
        success: false,
        message: "A user account with this email already exists."
      });
    }

    const selectedRole = role === "admin" ? "admin" : "employee";
    let linkedEmployeeId = null;

    if (employeeId) {
      if (!mongoose.Types.ObjectId.isValid(employeeId)) {
        return res.status(400).json({
          success: false,
          message: "Invalid employeeId format."
        });
      }
      const employee = await Employee.findById(employeeId);
      if (!employee) {
        return res.status(404).json({
          success: false,
          message: "Selected employee record not found."
        });
      }
      linkedEmployeeId = employee._id;
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const newUser = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password: hashedPassword,
      role: selectedRole,
      employeeId: linkedEmployeeId,
      isActive: isActive !== undefined ? Boolean(isActive) : true
    });

    const populated = await User.findById(newUser._id)
      .select("-password")
      .populate("employeeId", "employeeCode fullName department designation status");

    return res.status(201).json({
      success: true,
      message: "User account created successfully.",
      data: populated
    });
  } catch (error) {
    next(error);
  }
}

// PUT /api/users/:id (Admin updates role, active status, linked employee, or resets password)
async function updateUser(req, res, next) {
  try {
    const userId = req.params.id;
    const { name, role, isActive, employeeId, newPassword } = req.body;

    const user = await User.findById(userId).select("+password");
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User account not found."
      });
    }

    if (name !== undefined && name.trim() !== "") {
      user.name = name.trim();
    }

    if (role !== undefined) {
      if (role !== "admin" && role !== "employee") {
        return res.status(400).json({
          success: false,
          message: "Role must be either 'admin' or 'employee'."
        });
      }
      user.role = role;
    }

    if (isActive !== undefined) {
      // Prevent admin from locking themselves out
      if (user._id.toString() === req.user._id.toString() && !isActive) {
        return res.status(400).json({
          success: false,
          message: "You cannot deactivate your own currently logged-in admin account."
        });
      }
      user.isActive = Boolean(isActive);
    }

    if (employeeId !== undefined) {
      if (employeeId === "" || employeeId === null) {
        user.employeeId = null;
      } else {
        if (!mongoose.Types.ObjectId.isValid(employeeId)) {
          return res.status(400).json({
            success: false,
            message: "Invalid employeeId format."
          });
        }
        const emp = await Employee.findById(employeeId);
        if (!emp) {
          return res.status(404).json({
            success: false,
            message: "Selected employee record not found."
          });
        }
        user.employeeId = emp._id;
      }
    }

    // Optional admin password reset
    if (newPassword && newPassword.trim() !== "") {
      if (newPassword.length < 6) {
        return res.status(400).json({
          success: false,
          message: "New password must be at least 6 characters long."
        });
      }
      const salt = await bcrypt.genSalt(10);
      user.password = await bcrypt.hash(newPassword, salt);
    }

    await user.save();

    const populated = await User.findById(user._id)
      .select("-password")
      .populate("employeeId", "employeeCode fullName department designation status");

    return res.status(200).json({
      success: true,
      message: "User account updated successfully.",
      data: populated
    });
  } catch (error) {
    next(error);
  }
}

// DELETE /api/users/:id (Admin deletes a user account safely)
async function deleteUser(req, res, next) {
  try {
    const userId = req.params.id;

    if (userId === req.user._id.toString()) {
      return res.status(400).json({
        success: false,
        message: "You cannot delete your own currently logged-in admin account."
      });
    }

    const deleted = await User.findByIdAndDelete(userId);
    if (!deleted) {
      return res.status(404).json({
        success: false,
        message: "User account not found."
      });
    }

    return res.status(200).json({
      success: true,
      message: "User account deleted successfully."
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getAllUsers: getAllUsers,
  createUser: createUser,
  updateUser: updateUser,
  deleteUser: deleteUser
};
