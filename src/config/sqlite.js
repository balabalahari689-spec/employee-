const fs = require('fs');
const path = require('path');
const Database = require('better-sqlite3');
const config = require('./env');

let dbInstance = null;

const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('admin', 'manager', 'employee')),
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  reset_token_hash TEXT,
  reset_token_expires_at TEXT,
  last_login_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS departments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE COLLATE NOCASE,
  code TEXT NOT NULL UNIQUE COLLATE NOCASE,
  description TEXT DEFAULT '',
  head_employee_id INTEGER,
  budget REAL NOT NULL DEFAULT 0 CHECK (budget >= 0),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS employees (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL UNIQUE,
  employee_code TEXT NOT NULL UNIQUE,
  first_name TEXT NOT NULL,
  last_name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE COLLATE NOCASE,
  phone TEXT DEFAULT '',
  department_id INTEGER,
  manager_id INTEGER,
  designation TEXT NOT NULL DEFAULT 'Software Engineer',
  employment_type TEXT NOT NULL DEFAULT 'full_time' CHECK (employment_type IN ('full_time', 'part_time', 'contract', 'intern')),
  join_date TEXT NOT NULL,
  date_of_birth TEXT,
  address TEXT DEFAULT '',
  base_salary REAL NOT NULL DEFAULT 0 CHECK (base_salary >= 0),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'on_leave', 'terminated')),
  leave_balance_casual INTEGER NOT NULL DEFAULT 12 CHECK (leave_balance_casual >= 0),
  leave_balance_sick INTEGER NOT NULL DEFAULT 10 CHECK (leave_balance_sick >= 0),
  leave_balance_earned INTEGER NOT NULL DEFAULT 15 CHECK (leave_balance_earned >= 0),
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (department_id) REFERENCES departments(id) ON DELETE SET NULL,
  FOREIGN KEY (manager_id) REFERENCES employees(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS attendance (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  employee_id INTEGER NOT NULL,
  date TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('present', 'absent', 'half_day', 'late', 'on_leave')),
  check_in TEXT,
  check_out TEXT,
  work_hours REAL NOT NULL DEFAULT 0 CHECK (work_hours >= 0),
  notes TEXT DEFAULT '',
  marked_by_user_id INTEGER,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (employee_id, date),
  FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE CASCADE,
  FOREIGN KEY (marked_by_user_id) REFERENCES users(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS leave_requests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  employee_id INTEGER NOT NULL,
  leave_type TEXT NOT NULL CHECK (leave_type IN ('casual', 'sick', 'earned', 'unpaid', 'maternity', 'paternity')),
  start_date TEXT NOT NULL,
  end_date TEXT NOT NULL,
  days INTEGER NOT NULL CHECK (days > 0),
  reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'cancelled')),
  reviewed_by_user_id INTEGER,
  review_remarks TEXT DEFAULT '',
  reviewed_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE CASCADE,
  FOREIGN KEY (reviewed_by_user_id) REFERENCES users(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS payroll (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  employee_id INTEGER NOT NULL,
  pay_period TEXT NOT NULL,
  basic_salary REAL NOT NULL CHECK (basic_salary >= 0),
  hra REAL NOT NULL DEFAULT 0 CHECK (hra >= 0),
  allowances REAL NOT NULL DEFAULT 0 CHECK (allowances >= 0),
  bonus REAL NOT NULL DEFAULT 0 CHECK (bonus >= 0),
  tax_deduction REAL NOT NULL DEFAULT 0 CHECK (tax_deduction >= 0),
  pf_deduction REAL NOT NULL DEFAULT 0 CHECK (pf_deduction >= 0),
  other_deductions REAL NOT NULL DEFAULT 0 CHECK (other_deductions >= 0),
  unpaid_leave_deduction REAL NOT NULL DEFAULT 0 CHECK (unpaid_leave_deduction >= 0),
  gross_salary REAL NOT NULL CHECK (gross_salary >= 0),
  total_deductions REAL NOT NULL CHECK (total_deductions >= 0),
  net_salary REAL NOT NULL CHECK (net_salary >= 0),
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'processed', 'paid')),
  payment_date TEXT,
  payment_method TEXT DEFAULT 'bank_transfer',
  notes TEXT DEFAULT '',
  generated_by_user_id INTEGER,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (employee_id, pay_period),
  FOREIGN KEY (employee_id) REFERENCES employees(id) ON DELETE CASCADE,
  FOREIGN KEY (generated_by_user_id) REFERENCES users(id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_employees_dept ON employees(department_id);
CREATE INDEX IF NOT EXISTS idx_employees_manager ON employees(manager_id);
CREATE INDEX IF NOT EXISTS idx_employees_status ON employees(status);
CREATE INDEX IF NOT EXISTS idx_attendance_date ON attendance(date);
CREATE INDEX IF NOT EXISTS idx_attendance_emp_date ON attendance(employee_id, date);
CREATE INDEX IF NOT EXISTS idx_leave_status ON leave_requests(status);
CREATE INDEX IF NOT EXISTS idx_leave_emp ON leave_requests(employee_id);
CREATE INDEX IF NOT EXISTS idx_payroll_period ON payroll(pay_period);
CREATE INDEX IF NOT EXISTS idx_payroll_emp ON payroll(employee_id);
`;

function initSqlite(dbPath = config.sqliteDbPath) {
  if (dbInstance) return dbInstance;

  const dir = path.dirname(dbPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  const db = new Database(dbPath);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  db.pragma('busy_timeout = 5000');

  db.exec(SCHEMA_SQL);
  dbInstance = db;
  return dbInstance;
}

function getDb() {
  if (!dbInstance) {
    return initSqlite();
  }
  return dbInstance;
}

function getSqliteStatus() {
  try {
    const db = getDb();
    const row = db.prepare('SELECT COUNT(*) AS count FROM users').get();
    return {
      connected: true,
      path: config.sqliteDbPath,
      usersCount: row.count,
    };
  } catch (err) {
    return {
      connected: false,
      path: config.sqliteDbPath,
      error: err.message,
    };
  }
}

function closeSqlite() {
  if (dbInstance) {
    dbInstance.close();
    dbInstance = null;
  }
}

module.exports = {
  initSqlite,
  getDb,
  getSqliteStatus,
  closeSqlite,
};
