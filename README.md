# Smart Employee Management and Performance Tracking System

A beginner-to-intermediate full-stack B.Tech academic project built using **Node.js, Express.js, MongoDB Atlas (Mongoose), SQLite, JWT, bcryptjs, Node.js Streams, Bootstrap 5, and Chart.js**.

---

## 1. Tech Stack

- **Backend:** Node.js, Express.js, RESTful APIs
- **Primary Database:** MongoDB Atlas (via Mongoose) for `users`, `employees`, `attendances`, and `performances`
- **Relational Database:** SQLite (`employee_management.db`) for `departments` and `designations` (Primary Keys, Foreign Keys, Parameterized Queries, JOINs)
- **Security:** JWT Authentication, bcryptjs password hashing, role-based middleware, input validation
- **Core Node.js Concepts:** `fs` module (callbacks, Promises, async/await), `Buffer`, `Readable`/`Transform`/`Writable` streams, `.pipe()`, CSV export
- **Frontend:** HTML5, CSS3, Vanilla JavaScript (`fetch()`), Bootstrap 5, Chart.js

---

## 2. Folder Structure

```text
smart-employee-management/
├── backend/
│   ├── config/          # mongodb.js, sqlite.js
│   ├── controllers/     # 6 module controllers
│   ├── database/        # employee_management.db (auto-created)
│   ├── logs/            # app.log & error.log (auto-created)
│   ├── middleware/      # auth, role, validation, error, logger
│   ├── models/          # User, Employee, Attendance, Performance
│   ├── routes/          # 6 Express route files
│   ├── scripts/         # seed.js (optional initial admin + sample records)
│   ├── services/        # attendanceService.js, reportService.js
│   ├── utils/           # fileLogger.js, csvExporter.js
│   ├── .env
│   ├── .env.example
│   ├── package.json
│   └── server.js
├── frontend/
│   ├── css/style.css
│   ├── js/              # api, auth, dashboard, employees, attendance, performance, departments, reports, profile
│   └── *.html           # 14 clean responsive pages
├── docs/
│   └── MODULE_EXPLANATIONS.md
├── postman/
│   └── smart-employee-management.postman_collection.json
└── README.md
```

---

## 3. Setup & Running Locally

### Step 1: Install Backend Dependencies
```bash
cd backend
npm install
```
*(On Windows PowerShell if `npm.ps1` is blocked by execution policy, use `npm.cmd install`.)*

### Step 2: Configure Environment Variables
Edit `backend/.env` and replace the placeholders:
```env
MONGO_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/smart_employee_db?retryWrites=true&w=majority
JWT_SECRET=your_long_random_secret_key
PORT=5000
```
Never commit real credentials to Git.

### Step 3: Seed Initial Admin Account (Optional Sample Data)
```bash
npm run seed
```
This creates:
- **Admin:** `admin@smartemp.com` / `Admin@123`
- **3 Sample Employees** (only if `employees` collection is empty), password: `Employee@123`

### Step 4: Start the Server
```bash
npm start
```
Open your browser at:
```text
http://localhost:5000/login.html
```
Express serves both the REST API (`/api/*`) and the frontend pages on port `5000`.

---

## 4. Database Schemas

### MongoDB Collections
1. **users:** `name`, `email` (unique), `password` (bcrypt hashed, `select: false`), `role` (`admin`/`employee`), `employeeId` (ObjectId ref `Employee`), `isActive`, `createdAt`
2. **employees:** `employeeCode` (unique), `fullName`, `email` (unique), `phone`, `department`, `designation`, `joiningDate`, `salary`, `status` (`Active`/`Inactive`), `createdAt`
3. **attendances:** `employeeId` (ObjectId ref `Employee`), `attendanceDate` (`YYYY-MM-DD` local date), `checkInTime`, `status` (`Present`/`Absent`/`Leave`), `remarks`, `createdAt` — **Unique compound index on `{ employeeId: 1, attendanceDate: 1 }`**
4. **performances:** `employeeId` (ObjectId ref `Employee`), `taskName`, `taskDescription`, `completionPercentage` (`0–100`), `rating` (`1–5`), `feedback`, `reviewDate`, `reviewedBy` (ObjectId ref `User`), `createdAt`

### SQLite Relational Tables (`backend/database/employee_management.db`)
1. **departments:** `id` (PK), `departmentName` (UNIQUE), `description`
2. **designations:** `id` (PK), `designationName`, `departmentId` (FK -> `departments.id`)

---

## 5. REST API Endpoints

| Module | Method | Endpoint | Access |
| --- | --- | --- | --- |
| Health | GET | `/api/health` | Public |
| Auth | POST | `/api/auth/register` | Admin |
| Auth | POST | `/api/auth/login` | Public |
| Auth | GET | `/api/auth/me` | Authenticated |
| Auth | PUT | `/api/auth/profile` | Authenticated |
| Employees | POST | `/api/employees` | Admin |
| Employees | GET | `/api/employees` | Admin |
| Employees | GET | `/api/employees/:id` | Admin / Owner |
| Employees | PUT | `/api/employees/:id` | Admin |
| Employees | DELETE | `/api/employees/:id` (`?mode=deactivate`) | Admin |
| Attendance | POST | `/api/attendance/mark` | Employee (JWT identity) |
| Attendance | POST | `/api/attendance` | Admin |
| Attendance | GET | `/api/attendance` | Admin |
| Attendance | GET | `/api/attendance/my-attendance` | Employee |
| Attendance | GET | `/api/attendance/summary` | Admin |
| Attendance | GET | `/api/attendance/:id` | Admin / Owner |
| Attendance | PUT | `/api/attendance/:id` | Admin |
| Performance | POST | `/api/performance` | Admin |
| Performance | GET | `/api/performance` | Admin |
| Performance | GET | `/api/performance/my-performance` | Employee |
| Performance | GET | `/api/performance/:id` | Admin / Owner |
| Performance | PUT | `/api/performance/:id` | Admin |
| Performance | DELETE | `/api/performance/:id` | Admin |
| Departments | POST/PUT/DELETE | `/api/departments`, `/api/departments/:id` | Admin |
| Departments | GET | `/api/departments` | Authenticated |
| Designations | POST/DELETE | `/api/designations`, `/api/designations/:id` | Admin |
| Designations | GET | `/api/designations` | Authenticated |
| Reports | GET | `/api/reports/dashboard` | Admin |
| Reports | GET | `/api/reports/attendance` | Admin |
| Reports | GET | `/api/reports/performance` | Admin |
| Reports | GET | `/api/reports/export-attendance` | Admin (Streamed CSV) |
| Reports | GET | `/api/reports/logs?type=app\|error` | Admin (`fs.promises`) |

---

## 6. Postman Testing Guide

1. Import `postman/smart-employee-management.postman_collection.json` into Postman.
2. Run **0. Health Check → GET Server & DB Health** to confirm Express, MongoDB, and SQLite are online.
3. Run **1. Authentication → POST Admin Login**. The test script automatically stores `adminToken`.
4. Run **2. Employees → POST Create Employee** (`createLogin: true`). The script saves `employeeId`.
5. Run **1. Authentication → POST Employee Login** to save `employeeToken`.
6. Run **3. Attendance → POST Mark Own Attendance**. Run it a second time to verify `409 Conflict` duplicate prevention!
7. Run **4. Performance → POST Add Performance Review** and **GET My Performance**.
8. Run **5. Departments & Reports → GET Export Attendance CSV (Stream)** to verify Node.js stream piping.

---

## 7. Five Group Members' Contributions

See [docs/MODULE_EXPLANATIONS.md](docs/MODULE_EXPLANATIONS.md) for full viva explanations, sample inputs/outputs, and module-by-module file breakdowns for all 5 group members.

- **Member 1:** Employee Management Module (`employeeController.js`, `employeeRoutes.js`, `Employee.js`, `employees.js`, `employees.html`, `add-employee.html`, `employee-details.html`)
- **Member 2:** Attendance Management Module (`attendanceController.js`, `attendanceRoutes.js`, `Attendance.js`, `attendanceService.js`, `attendance.js`, `attendance.html`, `my-attendance.html`)
- **Member 3:** Performance Management Module (`performanceController.js`, `performanceRoutes.js`, `Performance.js`, `performance.js`, `performance.html`, `my-performance.html`)
- **Member 4:** Authentication & User Management Module (`authController.js`, `authRoutes.js`, `User.js`, `authMiddleware.js`, `roleMiddleware.js`, `validationMiddleware.js`, `auth.js`, `login.html`, `profile.html`)
- **Member 5:** Admin Dashboard, Reports, SQLite & Streams (`reportController.js`, `reportRoutes.js`, `departmentController.js`, `departmentRoutes.js`, `reportService.js`, `sqlite.js`, `mongodb.js`, `fileLogger.js`, `csvExporter.js`, `dashboard.js`, `departments.js`, `reports.js`, `admin-dashboard.html`, `departments.html`, `reports.html`)

---

## 8. Screenshots Note

Once you add your MongoDB Atlas `MONGO_URI` in `backend/.env` and start the server (`npm start`), capture screenshots of:
- Login Page
- Admin Dashboard (with Chart.js charts)
- Employee Directory & Add Employee
- My Attendance Page (after clicking Mark Attendance)
- Performance Management & My Performance
- SQLite Departments & Designations Page
- Reports & Streamed CSV Export + Logs Viewer
