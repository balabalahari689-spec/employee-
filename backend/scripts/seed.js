// Optional seed script to create an initial Admin account and sample demo records
// Run with: npm run seed
const path = require("path");
const dotenv = require("dotenv");
const bcrypt = require("bcryptjs");
const mongoose = require("mongoose");

dotenv.config({ path: path.join(__dirname, "..", ".env") });

const connectMongoDB = require("../config/mongodb");
const User = require("../models/User");
const Employee = require("../models/Employee");
const Attendance = require("../models/Attendance");
const Performance = require("../models/Performance");
const { getLocalDateString } = require("../services/attendanceService");

async function runSeed() {
  const connected = await connectMongoDB();
  if (!connected) {
    console.error("Please configure MONGO_URI in backend/.env before running the seed script.");
    process.exit(1);
  }

  try {
    // 1. Create initial admin user if it does not already exist
    const adminEmail = process.env.SEED_ADMIN_EMAIL || "admin@smartemp.com";
    const adminPassword = process.env.SEED_ADMIN_PASSWORD || "Admin@123";

    let adminUser = await User.findOne({ email: adminEmail });
    if (!adminUser) {
      const salt = await bcrypt.genSalt(10);
      const hashedPassword = await bcrypt.hash(adminPassword, salt);

      adminUser = await User.create({
        name: "System Administrator",
        email: adminEmail,
        password: hashedPassword,
        role: "admin",
        isActive: true
      });
      console.log(`[Seed] Created Admin account: ${adminEmail} / ${adminPassword}`);
    } else {
      console.log(`[Seed] Admin account already exists: ${adminEmail}`);
    }

    // 2. Optionally create sample employees only if the employees collection is empty
    const employeeCount = await Employee.countDocuments();
    if (employeeCount === 0) {
      const sampleEmployees = [
        {
          employeeCode: "EMP001",
          fullName: "Aarav Sharma",
          email: "aarav.sharma@smartemp.com",
          phone: "9876543210",
          department: "Engineering",
          designation: "Software Engineer",
          joiningDate: new Date("2025-01-15"),
          salary: 65000,
          status: "Active"
        },
        {
          employeeCode: "EMP002",
          fullName: "Priya Nair",
          email: "priya.nair@smartemp.com",
          phone: "9876543211",
          department: "Human Resources",
          designation: "HR Executive",
          joiningDate: new Date("2025-03-01"),
          salary: 48000,
          status: "Active"
        },
        {
          employeeCode: "EMP003",
          fullName: "Rohan Verma",
          email: "rohan.verma@smartemp.com",
          phone: "9876543212",
          department: "Finance",
          designation: "Financial Analyst",
          joiningDate: new Date("2025-06-10"),
          salary: 58000,
          status: "Active"
        }
      ];

      const empSalt = await bcrypt.genSalt(10);
      const empHashedPassword = await bcrypt.hash("Employee@123", empSalt);
      const today = getLocalDateString();

      for (let i = 0; i < sampleEmployees.length; i++) {
        const emp = await Employee.create(sampleEmployees[i]);

        await User.create({
          name: emp.fullName,
          email: emp.email,
          password: empHashedPassword,
          role: "employee",
          employeeId: emp._id,
          isActive: true
        });

        await Attendance.create({
          employeeId: emp._id,
          attendanceDate: today,
          checkInTime: i === 2 ? "" : "09:15:00",
          status: i === 2 ? "Leave" : "Present",
          remarks: i === 2 ? "Planned personal leave" : "On time"
        });

        await Performance.create({
          employeeId: emp._id,
          taskName: `Q1 Milestone - ${emp.department}`,
          taskDescription: "Completed assigned quarterly deliverable on schedule.",
          completionPercentage: 85 + i * 5,
          rating: 4 + (i === 0 ? 1 : 0),
          feedback: "Good consistency and teamwork.",
          reviewDate: new Date(),
          reviewedBy: adminUser._id
        });
      }

      console.log("[Seed] Created 3 sample employees (default login password: Employee@123)");
    } else {
      console.log("[Seed] Employees collection already has data; skipped sample records.");
    }
  } catch (error) {
    console.error("[Seed] Error:", error.message);
  } finally {
    await mongoose.connection.close();
    console.log("[Seed] Finished.");
  }
}

runSeed();
