const path = require("path");
const dotenv = require("dotenv");
const bcrypt = require("bcryptjs");
const mongoose = require("mongoose");

dotenv.config({ path: path.join(__dirname, "..", ".env") });

async function linkAndResetCredentials() {
  const mongoUri = process.env.MONGODB_URI || process.env.MONGO_URI;
  await mongoose.connect(mongoUri, { dbName: "smart_employee_db" });
  const db = mongoose.connection.getClient().db("smart_employee_db");

  const employees = await db.collection("employees").find().toArray();
  const byCode = {};
  const byFirstName = {};

  for (let i = 0; i < employees.length; i++) {
    const emp = employees[i];
    byCode[emp.employeeCode.toUpperCase()] = emp._id;
    const firstName = emp.fullName.split(" ")[0].toUpperCase();
    byFirstName[firstName] = emp._id;
  }

  // Hash clean demo passwords with bcrypt
  const adminHash = await bcrypt.hash("Admin@123", 10);
  const employeeHash = await bcrypt.hash("Employee@123", 10);

  // 1. Update users: fix placeholder employeeId strings + set login passwords
  const users = await db.collection("users").find().toArray();
  let updatedUsers = 0;

  for (let i = 0; i < users.length; i++) {
    const user = users[i];
    const updates = {};

    if (user.role === "admin") {
      updates.password = adminHash;
      updates.employeeId = null;
    } else {
      updates.password = employeeHash;

      if (typeof user.employeeId === "string") {
        // Match "REPLACE_WITH_RAHUL_EMPLOYEE_OBJECT_ID"
        const match = user.employeeId.match(/REPLACE_WITH_([A-Z]+)_EMPLOYEE_OBJECT_ID/);
        if (match && byFirstName[match[1]]) {
          updates.employeeId = byFirstName[match[1]];
        }
      }
    }

    await db.collection("users").updateOne({ _id: user._id }, { $set: updates });
    updatedUsers++;
  }

  // 2. Fix attendance placeholder employeeId strings ("REPLACE_EMP001_OBJECT_ID")
  const attendanceDocs = await db.collection("attendance").find().toArray();
  let linkedAttendance = 0;

  for (let i = 0; i < attendanceDocs.length; i++) {
    const doc = attendanceDocs[i];
    if (typeof doc.employeeId === "string") {
      const match = doc.employeeId.match(/REPLACE_(EMP\d+)_OBJECT_ID/);
      if (match && byCode[match[1]]) {
        await db
          .collection("attendance")
          .updateOne({ _id: doc._id }, { $set: { employeeId: byCode[match[1]] } });
        linkedAttendance++;
      }
    }
  }

  // 3. Fix performances placeholder employeeId strings ("REPLACE_WITH_EMP001_OBJECT_ID")
  const perfDocs = await db.collection("performances").find().toArray();
  let linkedPerf = 0;

  for (let i = 0; i < perfDocs.length; i++) {
    const doc = perfDocs[i];
    if (typeof doc.employeeId === "string") {
      const match = doc.employeeId.match(/REPLACE_WITH_(EMP\d+)_OBJECT_ID/);
      if (match && byCode[match[1]]) {
        await db
          .collection("performances")
          .updateOne({ _id: doc._id }, { $set: { employeeId: byCode[match[1]] } });
        linkedPerf++;
      }
    }
  }

  // 4. Create unique compound index on attendance (employeeId, attendanceDate) safely
  try {
    await db
      .collection("attendance")
      .createIndex({ employeeId: 1, attendanceDate: 1 }, { unique: true });
    console.log("[Index] Ensured unique compound index on attendance(employeeId, attendanceDate)");
  } catch (idxErr) {
    console.warn("[Index] Note:", idxErr.message);
  }

  console.log(
    `[Done] Updated ${updatedUsers} user accounts, linked ${linkedAttendance} attendance records, linked ${linkedPerf} performance records.`
  );

  await mongoose.disconnect();
}

linkAndResetCredentials().catch(function (err) {
  console.error("[FAIL]", err.message);
  process.exit(1);
});
