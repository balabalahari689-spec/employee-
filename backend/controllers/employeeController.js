const bcrypt = require("bcryptjs");
const Employee = require("../models/Employee");
const User = require("../models/User");
const Attendance = require("../models/Attendance");
const Performance = require("../models/Performance");

// POST /api/employees (Admin adds a new employee)
async function createEmployee(req, res, next) {
  let createdEmployee = null;

  try {
    const {
      employeeCode,
      fullName,
      email,
      phone,
      department,
      designation,
      joiningDate,
      salary,
      status,
      createLogin,
      password
    } = req.body;

    const normalizedEmail = email.trim().toLowerCase();
    const normalizedCode = employeeCode.trim().toUpperCase();

    // Check duplicate employeeCode or email with a specific, helpful message
    const existingByCode = await Employee.findOne({ employeeCode: normalizedCode });
    if (existingByCode) {
      return res.status(409).json({
        success: false,
        message: `Employee code "${normalizedCode}" already exists (${existingByCode.fullName}). Please use a new code (e.g. EMP013).`
      });
    }

    const existingByEmail = await Employee.findOne({ email: normalizedEmail });
    if (existingByEmail) {
      return res.status(409).json({
        success: false,
        message: `Employee email "${normalizedEmail}" already exists (${existingByEmail.fullName}). Please use a different email.`
      });
    }

    // Check duplicate login email before creating employee
    if (createLogin) {
      const existingUser = await User.findOne({ email: normalizedEmail });
      if (existingUser) {
        return res.status(409).json({
          success: false,
          message: "A login account with this email already exists."
        });
      }
    }

    // Save employee directly into MongoDB Atlas
    createdEmployee = await Employee.create({
      employeeCode: normalizedCode,
      fullName: fullName.trim(),
      email: normalizedEmail,
      phone: phone.trim(),
      department: department.trim(),
      designation: designation.trim(),
      joiningDate: new Date(joiningDate),
      salary: Number(salary),
      status: status || "Active"
    });

    // Optionally create a linked employee login account
    let loginAccountCreated = false;
    if (createLogin && password) {
      const salt = await bcrypt.genSalt(10);
      const hashedPassword = await bcrypt.hash(password, salt);

      await User.create({
        name: createdEmployee.fullName,
        email: createdEmployee.email,
        password: hashedPassword,
        role: "employee",
        employeeId: createdEmployee._id,
        isActive: createdEmployee.status === "Active"
      });
      loginAccountCreated = true;
    }

    return res.status(201).json({
      success: true,
      message: loginAccountCreated
        ? "Employee and linked login account created successfully."
        : "Employee created successfully.",
      data: createdEmployee,
      loginAccountCreated: loginAccountCreated
    });
  } catch (error) {
    // Clean up employee document if creating the linked User failed
    if (createdEmployee && createdEmployee._id) {
      await Employee.findByIdAndDelete(createdEmployee._id);
    }
    next(error);
  }
}

// GET /api/employees (Search, filter, and sort employees)
async function getAllEmployees(req, res, next) {
  try {
    const { search, department, status, sortBy, order } = req.query;

    const filter = {};

    // Case-insensitive search by employee full name
    if (search && search.trim() !== "") {
      filter.fullName = { $regex: search.trim(), $options: "i" };
    }

    // Filter by department
    if (department && department.trim() !== "") {
      filter.department = department.trim();
    }

    // Filter by status (Active or Inactive)
    if (status && (status === "Active" || status === "Inactive")) {
      filter.status = status;
    }

    // Sort by name or joining date (default: newest joining date or createdAt)
    let sortOptions = { createdAt: -1 };
    const sortDirection = order === "asc" ? 1 : -1;

    if (sortBy === "fullName" || sortBy === "name") {
      sortOptions = { fullName: sortDirection };
    } else if (sortBy === "joiningDate") {
      sortOptions = { joiningDate: sortDirection };
    }

    const employees = await Employee.find(filter).sort(sortOptions);

    return res.status(200).json({
      success: true,
      count: employees.length,
      data: employees
    });
  } catch (error) {
    next(error);
  }
}

// GET /api/employees/:id (Admin views any; employee views own profile only)
async function getEmployeeById(req, res, next) {
  try {
    const targetId = req.params.id;

    // Prevent employees from viewing other employees' private records
    if (
      req.user.role !== "admin" &&
      (!req.user.employeeId || req.user.employeeId.toString() !== targetId)
    ) {
      return res.status(403).json({
        success: false,
        message: "Access forbidden. You can only view your own employee details."
      });
    }

    const employee = await Employee.findById(targetId);
    if (!employee) {
      return res.status(404).json({
        success: false,
        message: "Employee not found."
      });
    }

    return res.status(200).json({
      success: true,
      data: employee
    });
  } catch (error) {
    next(error);
  }
}

// PUT /api/employees/:id (Admin updates employee details)
async function updateEmployee(req, res, next) {
  try {
    const targetId = req.params.id;
    const {
      employeeCode,
      fullName,
      email,
      phone,
      department,
      designation,
      joiningDate,
      salary,
      status
    } = req.body;

    const updates = {};
    if (employeeCode !== undefined) updates.employeeCode = employeeCode.trim().toUpperCase();
    if (fullName !== undefined) updates.fullName = fullName.trim();
    if (email !== undefined) updates.email = email.trim().toLowerCase();
    if (phone !== undefined) updates.phone = phone.trim();
    if (department !== undefined) updates.department = department.trim();
    if (designation !== undefined) updates.designation = designation.trim();
    if (joiningDate !== undefined) updates.joiningDate = new Date(joiningDate);
    if (salary !== undefined) {
      const salaryNum = Number(salary);
      if (isNaN(salaryNum) || salaryNum < 0) {
        return res.status(400).json({
          success: false,
          message: "Salary must be a non-negative number."
        });
      }
      updates.salary = salaryNum;
    }
    if (status !== undefined) {
      if (status !== "Active" && status !== "Inactive") {
        return res.status(400).json({
          success: false,
          message: "Status must be either Active or Inactive."
        });
      }
      updates.status = status;
    }

    const updatedEmployee = await Employee.findByIdAndUpdate(targetId, updates, {
      new: true,
      runValidators: true
    });

    if (!updatedEmployee) {
      return res.status(404).json({
        success: false,
        message: "Employee not found."
      });
    }

    // Keep linked User account status, name, and email in sync
    const userUpdates = {};
    if (updates.fullName) userUpdates.name = updates.fullName;
    if (updates.email) userUpdates.email = updates.email;
    if (updates.status) userUpdates.isActive = updates.status === "Active";

    if (Object.keys(userUpdates).length > 0) {
      await User.findOneAndUpdate({ employeeId: updatedEmployee._id }, userUpdates);
    }

    return res.status(200).json({
      success: true,
      message: "Employee updated successfully.",
      data: updatedEmployee
    });
  } catch (error) {
    next(error);
  }
}

// DELETE /api/employees/:id (Admin deletes or deactivates employee)
async function deleteEmployee(req, res, next) {
  try {
    const targetId = req.params.id;
    const mode = req.query.mode;

    const employee = await Employee.findById(targetId);
    if (!employee) {
      return res.status(404).json({
        success: false,
        message: "Employee not found."
      });
    }

    // Soft deactivation option: ?mode=deactivate
    if (mode === "deactivate") {
      employee.status = "Inactive";
      await employee.save();
      await User.findOneAndUpdate({ employeeId: employee._id }, { isActive: false });

      return res.status(200).json({
        success: true,
        message: "Employee deactivated successfully.",
        data: employee
      });
    }

    // Permanent delete: remove employee and associated login/attendance/performance records
    await Attendance.deleteMany({ employeeId: employee._id });
    await Performance.deleteMany({ employeeId: employee._id });
    await User.deleteMany({ employeeId: employee._id });
    await Employee.findByIdAndDelete(employee._id);

    return res.status(200).json({
      success: true,
      message: "Employee and associated records deleted successfully."
    });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  createEmployee: createEmployee,
  getAllEmployees: getAllEmployees,
  getEmployeeById: getEmployeeById,
  updateEmployee: updateEmployee,
  deleteEmployee: deleteEmployee
};
