const fs = require("fs");
const path = require("path");
const { DatabaseSync } = require("node:sqlite");

// Store the real SQLite database file inside backend/database/
const dbFolderPath = path.join(__dirname, "..", "database");
const dbFilePath = path.join(dbFolderPath, "employee_management.db");

let db = null;

// Create the database folder if it does not exist yet
if (!fs.existsSync(dbFolderPath)) {
  fs.mkdirSync(dbFolderPath, { recursive: true });
}

// Convert SQLite rows to plain objects for easy JSON handling
function toPlainRow(row) {
  if (!row) {
    return undefined;
  }
  return Object.assign({}, row);
}

// Helper for parameterized INSERT, UPDATE, and DELETE queries
async function runQuery(sql, params) {
  const queryParams = params || [];
  const statement = db.prepare(sql);
  const result = statement.run(...queryParams);
  return {
    lastID: Number(result.lastInsertRowid || 0),
    changes: Number(result.changes || 0)
  };
}

// Helper to fetch a single row using a parameterized SELECT query
async function getOne(sql, params) {
  const queryParams = params || [];
  const statement = db.prepare(sql);
  const row = statement.get(...queryParams);
  return toPlainRow(row);
}

// Helper to fetch multiple rows using a parameterized SELECT query
async function getAll(sql, params) {
  const queryParams = params || [];
  const statement = db.prepare(sql);
  const rows = statement.all(...queryParams);
  return rows.map(toPlainRow);
}

// Insert initial reference data only when the departments table is empty
async function seedDefaultDepartments() {
  const countRow = await getOne("SELECT COUNT(*) AS total FROM departments");
  if (countRow && countRow.total > 0) {
    return;
  }

  const defaultDepartments = [
    {
      name: "IT",
      description: "Information Technology department",
      designations: ["Software Developer", "Backend Developer", "Frontend Developer"]
    },
    {
      name: "HR",
      description: "Human Resources department",
      designations: ["HR Manager", "HR Executive"]
    },
    {
      name: "Finance",
      description: "Financial management department",
      designations: ["Accountant", "Financial Analyst"]
    },
    {
      name: "Marketing",
      description: "Marketing and promotion department",
      designations: ["Marketing Executive"]
    },
    {
      name: "Sales",
      description: "Sales and customer management department",
      designations: ["Sales Manager"]
    },
    {
      name: "Operations",
      description: "Daily business operations department",
      designations: ["Operations Executive"]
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

// Open the SQLite database using Node's built-in node:sqlite module
// (Works cleanly on both Windows and Linux without native GLIBC binary issues)
async function connectSQLite() {
  try {
    db = new DatabaseSync(dbFilePath);

    // Enable foreign key constraint enforcement in SQLite
    db.exec("PRAGMA foreign_keys = ON;");

    // Create departments table
    db.exec(`
      CREATE TABLE IF NOT EXISTS departments (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        departmentName TEXT UNIQUE NOT NULL,
        description TEXT DEFAULT ''
      );
    `);

    // Create designations table linked to departments via foreign key
    db.exec(`
      CREATE TABLE IF NOT EXISTS designations (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        designationName TEXT NOT NULL,
        departmentId INTEGER NOT NULL,
        FOREIGN KEY (departmentId) REFERENCES departments(id) ON DELETE RESTRICT,
        UNIQUE (designationName, departmentId)
      );
    `);

    await seedDefaultDepartments();
    console.log("[SQLite] Connected successfully to employee_management.db");
    return db;
  } catch (error) {
    console.error("[SQLite] Connection/setup error:", error.message);
    throw error;
  }
}

module.exports = {
  connectSQLite: connectSQLite,
  runQuery: runQuery,
  getOne: getOne,
  getAll: getAll
};
