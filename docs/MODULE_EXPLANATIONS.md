# Module Explanations & Viva Guide (5 Group Members)

This guide explains every module simply so each B.Tech group member can understand and explain their assigned files during project review and viva.

---

## Member 1 — Employee Management Module

**Purpose:** Manage employee records in MongoDB Atlas with full CRUD, searching, department/status filtering, sorting, and optional linked user account creation.

**Important Files:**
- `backend/models/Employee.js` — Mongoose schema defining `employeeCode` (unique), `fullName`, `email` (unique), `phone`, `department`, `designation`, `joiningDate`, `salary`, `status`.
- `backend/controllers/employeeController.js` — `createEmployee`, `getAllEmployees`, `getEmployeeById`, `updateEmployee`, `deleteEmployee`.
- `backend/routes/employeeRoutes.js` — Protects routes with `authenticateUser` and `authorizeAdmin` (employees can only view their own record).
- `frontend/js/employees.js`, `employees.html`, `add-employee.html`, `employee-details.html`.

**Key Concepts to Explain in Viva:**
- **Case-insensitive search:** `{ fullName: { $regex: search, $options: "i" } }`.
- **Deactivate vs Delete:** `?mode=deactivate` sets `status: "Inactive"` and linked `User.isActive = false` without losing history.
- **Linked Login Account:** If `createLogin: true`, password is hashed with `bcryptjs` and a `User` document is created referencing `employeeId`. If user creation fails, the orphan employee record is cleaned up.
- **SQLite Dropdown Integration:** Departments and designations are loaded from `/api/departments` and `/api/designations` (SQLite) when adding/editing employees.

**Sample Input (`POST /api/employees`):**
```json
{
  "employeeCode": "EMP101",
  "fullName": "Neha Kulkarni",
  "email": "neha@smartemp.com",
  "phone": "9876543210",
  "department": "Engineering",
  "designation": "Software Engineer",
  "joiningDate": "2026-01-10",
  "salary": 62000,
  "status": "Active",
  "createLogin": true,
  "password": "Password@123"
}
```
**Sample Output (`201 Created`):**
Returns `{ "success": true, "message": "...", "data": { "_id": "...", ... }, "loginAccountCreated": true }`.

---

## Member 2 — Attendance Management Module

**Purpose:** Daily employee attendance tracking with strict JWT identity verification, duplicate prevention, local timezone handling, and attendance percentage calculations.

**Important Files:**
- `backend/models/Attendance.js` — Schema with compound unique index `{ employeeId: 1, attendanceDate: 1 }`.
- `backend/services/attendanceService.js` — `getLocalDateString()`, `getLocalTimeString()`, `calculateAttendanceStats()`.
- `backend/controllers/attendanceController.js` — `markAttendance`, `createAttendanceByAdmin`, `getAllAttendance`, `getMyAttendance`, `getAttendanceSummary`, `getAttendanceById`, `updateAttendance`.
- `backend/routes/attendanceRoutes.js` — Static routes (`/mark`, `/my-attendance`, `/summary`) placed **before** dynamic `/:id`.
- `frontend/js/attendance.js`, `attendance.html`, `my-attendance.html`.

**Key Concepts to Explain in Viva:**
- **Security:** `markAttendance` ALWAYS reads `req.user.employeeId` from the verified JWT user, NEVER from `req.body.employeeId`.
- **Duplicate Prevention (Two Layers):** First checked via `Attendance.findOne({ employeeId, attendanceDate: today })` returning `409 Conflict`, AND enforced at database level by the unique compound index.
- **Timezone Safety:** Dates are stored as local `YYYY-MM-DD` strings so UTC offsets never shift today's attendance to yesterday or tomorrow.
- **Attendance Formula:** `(Present Days / (Present Days + Absent Days)) × 100`.

**Sample Output (`GET /api/attendance/my-attendance`):**
```json
{
  "success": true,
  "today": "2026-12-31",
  "markedToday": true,
  "stats": {
    "presentDays": 18,
    "absentDays": 2,
    "leaveDays": 1,
    "totalWorkingDays": 20,
    "attendancePercentage": 90
  },
  "data": [ ... ]
}
```

---

## Member 3 — Performance Management Module

**Purpose:** Track employee tasks, completion percentages (`0–100`), ratings (`1–5`), and manager feedback, plus calculate average performance scores using MongoDB aggregation.

**Important Files:**
- `backend/models/Performance.js` — References both `Employee` (`employeeId`) and `User` (`reviewedBy`).
- `backend/controllers/performanceController.js` — Full CRUD plus `getMyPerformance` using `Performance.aggregate()`.
- `backend/routes/performanceRoutes.js` — Ensures `/my-performance` is placed before `/:id`.
- `frontend/js/performance.js`, `performance.html`, `my-performance.html`.

**Key Concepts to Explain in Viva:**
- **Mongoose Aggregation:** `$match` filters records for the logged-in employee and `$group` calculates `$avg` for `rating` and `completionPercentage`.
- **Filtering & Sorting:** Supports search by `taskName` (`$regex`), filter by `employeeId`/`rating`, and sorting by `rating`, `completionPercentage`, or `reviewDate`.
- **Authorization:** Only Admin can create, update, or delete reviews. Employees can only read their own reviews.

---

## Member 4 — Authentication & User Management Module

**Purpose:** Secure registration, login, bcrypt password hashing, JWT creation/verification, role-based access control, validation, and profile updates.

**Important Files:**
- `backend/models/User.js` — `password` has `select: false` so it is never accidentally returned in API JSON.
- `backend/controllers/authController.js` — `registerUser`, `loginUser`, `getCurrentUser`, `updateOwnProfile`.
- `backend/middleware/authMiddleware.js` — Verifies `Authorization: Bearer <token>`, fetches fresh user from MongoDB, checks `isActive`, attaches `req.user`.
- `backend/middleware/roleMiddleware.js` — `authorizeAdmin`, `authorizeEmployee`, `authorizeRoles`.
- `backend/middleware/validationMiddleware.js` — Validates email, password length, ObjectId format, salary, ratings, and attendance status.
- `frontend/js/auth.js`, `js/profile.js`, `login.html`, `profile.html`.

**JWT Flow (Easy Viva Explanation):**
1. User submits email & password to `POST /api/auth/login`.
2. Backend checks password using `bcrypt.compare()`.
3. Backend signs JWT with `jwt.sign({ userId, role }, process.env.JWT_SECRET, { expiresIn: "1d" })`.
4. Frontend stores token in `localStorage` and sends `Authorization: Bearer <token>` on every API call via `apiRequest()`.
5. `authMiddleware.js` verifies the token signature and sets `req.user`.

---

## Member 5 — Admin Dashboard, Reports, SQLite, Logging & Streams

**Purpose:** Combine all modules into the Admin Dashboard, manage SQLite relational reference tables, demonstrate Node.js `fs` logging, and stream CSV exports using Buffers & Streams.

**Important Files:**
- `backend/config/mongodb.js` & `backend/config/sqlite.js` — Dual-database integration.
- `backend/controllers/departmentController.js` & `routes/departmentRoutes.js` — Parameterized SQLite CRUD (`?`), Foreign Keys (`PRAGMA foreign_keys = ON`), `LEFT JOIN`, and `INNER JOIN`.
- `backend/services/reportService.js` — Live MongoDB aggregations for KPI cards and Chart.js charts.
- `backend/utils/fileLogger.js` — Callback-based `fs.appendFile` (`app.log`), Promise/async-await `fs.promises.appendFile` (`error.log`), and `fs.promises.readFile` (log viewer).
- `backend/utils/csvExporter.js` — `Readable.from()` → `Transform` (converting rows into UTF-8 `Buffer.from(...)`) → `.pipe(res)` HTTP Writable stream.
- `backend/middleware/loggerMiddleware.js` & `errorMiddleware.js` — Centralized request logging and error handling (including Mongoose `11000`, `ValidationError`, `CastError`).
- `frontend/js/dashboard.js`, `departments.js`, `reports.js`, `admin-dashboard.html`, `departments.html`, `reports.html`.

**Why Both MongoDB and SQLite?**
- **MongoDB Atlas (NoSQL):** Main application database storing users, employees, attendance, and performance records (great for flexible documents and aggregation).
- **SQLite (Relational SQL):** Demonstrates primary keys, foreign keys (`departmentId`), parameterized queries preventing SQL injection, and JOIN queries (`designations INNER JOIN departments`).

**Stream Pipeline Explained:**
Instead of building one giant CSV string in RAM, `Readable.from(records)` emits one record at a time, `createAttendanceCsvTransform()` turns each record into a CSV `Buffer`, and `.pipe(res)` streams bytes directly to the browser download.
