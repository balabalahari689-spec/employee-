const fs = require("fs");
const path = require("path");
const sqlite3 = require("sqlite3").verbose();

// Store the SQLite database file inside backend/database/
const dbFolderPath = path.join(__dirname, "..", "database");
const dbFilePath = path.join(dbFolderPath, "employee_management.db");

let db = null;

// Create the database folder if it does not exist yet
if (!fs.existsSync(dbFolderPath)) {
  fs.mkdirSync(dbFolderPath, { recursive: true });
}

// Promise helper for INSERT, UPDATE, and DELETE queries
function runQuery(sql, params) {
  const queryParams = params || [];
  return new Promise(function (resolve, reject) {
    db.run(sql, queryParams, function (error) {
      if (error) {
        reject(error);
      } else {
        resolve({ lastID: this.lastID, changes: this.changes });
      }
    });
  });
}

// Promise helper to fetch a single row
function getOne(sql, params) {
  const queryParams = params || [];
  return new Promise(function (resolve, reject) {
    db.get(sql, queryParams, function (error, row) {
      if (error) {
        reject(error);
      } else {
        resolve(row);
      }
    });
  });
}

// Promise helper to fetch multiple rows
function getAll(sql, params) {
  const queryParams = params || [];
  return new Promise(function (resolve, reject) {
    db.all(sql, queryParams, function (error, rows) {
      if (error) {
        reject(error);
      } else {
        resolve(rows);
      }
    });
  });
}

// Insert initial reference data only when the departments table is empty
async function seedDefaultDepartments() {
  const countRow = await getOne("SELECT COUNT(*) AS total FROM departments");
  if (countRow && countRow.total > 0) {
    return;
  }

  const defaultDepartments = [
    {
      name: "Engineering",
      description: "Software development, architecture, and technical systems",
      designations: ["Software Engineer", "Senior Software Engineer", "Tech Lead"]
    },
    {
      name: "Human Resources",
      description: "Hiring, employee welfare, and policy management",
      designations: ["HR Executive", "HR Manager"]
    },
    {
      name: "Finance",
      description: "Accounting, payroll, and budget planning",
      designations: ["Accountant", "Financial Analyst"]
    },
    {
      name: "Operations",
      description: "Daily operations, logistics, and project coordination",
      designations: ["Operations Coordinator", "Operations Manager"]
    },
    {
      name: "Marketing",
      description: "Brand growth, campaigns, and digital outreach",
      designations: ["Marketing Executive", "Content Specialist"]
    }
  ];

  for (let i = 0; i < defaultDepartments.length; i++) {
    const dept = defaultDepartments[i];
    const result = await runQuery(
      "INSERT INTO departments (departmentName, description) VALUES (?, ?)",
      [dept.name, dept.description]
    );

    const departmentId = result.lastID;
    for (let j = 0; j < dept.designations.length; j++) {
      await runQuery(
        "INSERT INTO designations (designationName, departmentId) VALUES (?, ?)",
        [dept.designations[j], departmentId]
      );
    }
  }

  console.log("[SQLite] Inserted default departments and designations");
}

// Open the SQLite database and create the relational tables
function connectSQLite() {
  return new Promise(function (resolve, reject) {
    db = new sqlite3.Database(dbFilePath, async function (error) {
      if (error) {
        console.error("[SQLite] Connection error:", error.message);
        reject(error);
        return;
      }

      try {
        // Enable foreign key constraint enforcement in SQLite
        await runQuery("PRAGMA foreign_keys = ON");

        // Create departments table
        await runQuery(
          `CREATE TABLE IF NOT EXISTS departments (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            departmentName TEXT UNIQUE NOT NULL,
            description TEXT DEFAULT ''
          )`
        );

        // Create designations table linked to departments via foreign key
        await runQuery(
          `CREATE TABLE IF NOT EXISTS designations (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            designationName TEXT NOT NULL,
            departmentId INTEGER NOT NULL,
            FOREIGN KEY (departmentId) REFERENCES departments(id) ON DELETE RESTRICT,
            UNIQUE (designationName, departmentId)
          )`
        );

        await seedDefaultDepartments();
        console.log("[SQLite] Connected successfully to employee_management.db");
        resolve(db);
      } catch (setupError) {
        console.error("[SQLite] Table setup error:", setupError.message);
        reject(setupError);
      }
    });
  });
}

module.exports = {
  connectSQLite: connectSQLite,
  runQuery: runQuery,
  getOne: getOne,
  getAll: getAll
};
