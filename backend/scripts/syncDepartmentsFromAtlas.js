// Safe migration helper: copies departments & designations from the Atlas "SQLite"
// MongoDB database into the REAL local SQLite database (employee_management.db).
// Strictly READ-ONLY on MongoDB Atlas; never deletes or overwrites Atlas data.
// Run with: node scripts/syncDepartmentsFromAtlas.js
const path = require("path");
const dotenv = require("dotenv");
const mongoose = require("mongoose");

dotenv.config({ path: path.join(__dirname, "..", ".env") });

const { connectSQLite, runQuery, getOne } = require("../config/sqlite");

async function syncDepartmentsAndDesignations() {
  const mongoUri = process.env.MONGODB_URI || process.env.MONGO_URI;
  if (!mongoUri) {
    console.error("MONGODB_URI is missing in backend/.env");
    process.exit(1);
  }

  const replaceDefaults = process.argv.includes("--replace-local");

  await connectSQLite();

  try {
    await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 10000 });
    // Atlas database name is capitalized "SQLite"
    const atlasSqliteDb = mongoose.connection.getClient().db("SQLite");

    const atlasDepts = await atlasSqliteDb.collection("departments").find().toArray();
    const atlasDesigs = await atlasSqliteDb.collection("designations").find().toArray();

    console.log(
      `[Sync] Found ${atlasDepts.length} departments and ${atlasDesigs.length} designations in Atlas 'SQLite' DB.`
    );

    if (replaceDefaults && atlasDepts.length > 0) {
      // Clear local SQLite placeholder rows only (never touches Atlas!)
      await runQuery("DELETE FROM designations");
      await runQuery("DELETE FROM departments");
      console.log("[Sync] Cleared local SQLite tables before importing exact Atlas records.");
    }

    // Map Atlas departmentId ("DEPT001"), _id, and name to local SQLite integer id
    const deptIdMap = {};
    let insertedDepts = 0;

    for (let i = 0; i < atlasDepts.length; i++) {
      const doc = atlasDepts[i];
      const deptName = (doc.departmentName || doc.name || "").trim();
      const description = (doc.description || "").trim();
      if (!deptName) continue;

      let existing = await getOne(
        "SELECT id FROM departments WHERE departmentName = ?",
        [deptName]
      );

      if (!existing) {
        const result = await runQuery(
          "INSERT INTO departments (departmentName, description) VALUES (?, ?)",
          [deptName, description]
        );
        existing = { id: result.lastID };
        insertedDepts++;
      }

      if (doc.departmentId) deptIdMap[String(doc.departmentId)] = existing.id;
      if (doc._id) deptIdMap[doc._id.toString()] = existing.id;
      deptIdMap[deptName.toLowerCase()] = existing.id;
    }

    let insertedDesigs = 0;
    for (let i = 0; i < atlasDesigs.length; i++) {
      const doc = atlasDesigs[i];
      const desName = (doc.designationName || doc.name || "").trim();
      if (!desName) continue;

      let localDeptId = null;
      if (doc.departmentId && deptIdMap[String(doc.departmentId)]) {
        localDeptId = deptIdMap[String(doc.departmentId)];
      } else if (doc.departmentName && deptIdMap[doc.departmentName.trim().toLowerCase()]) {
        localDeptId = deptIdMap[doc.departmentName.trim().toLowerCase()];
      }

      if (!localDeptId) {
        console.warn(`[Sync] Skipping designation "${desName}" (department not matched)`);
        continue;
      }

      const existing = await getOne(
        "SELECT id FROM designations WHERE designationName = ? AND departmentId = ?",
        [desName, localDeptId]
      );

      if (!existing) {
        await runQuery(
          "INSERT INTO designations (designationName, departmentId) VALUES (?, ?)",
          [desName, localDeptId]
        );
        insertedDesigs++;
      }
    }

    const totalDepts = await getOne("SELECT COUNT(*) AS total FROM departments");
    const totalDesigs = await getOne("SELECT COUNT(*) AS total FROM designations");

    console.log(
      `[Sync] Completed safely: inserted ${insertedDepts} dept(s) and ${insertedDesigs} designation(s). Local SQLite totals: ${totalDepts.total} departments, ${totalDesigs.total} designations.`
    );
  } catch (error) {
    console.error("[Sync] Error:", error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

syncDepartmentsAndDesignations();
