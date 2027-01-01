# Member 5: Admin Dashboard, Reports, SQLite, Logging & Streams

## Responsibility
Overall system integration (`server.js`), dual database setup (**MongoDB Atlas + local SQLite**), relational CRUD with Foreign Keys & JOINs, Admin/Employee dashboards with **Chart.js**, reports, asynchronous **`fs` file logging**, and **Node.js Streams CSV export**.

## Files Included
### Backend
- `backend/server.js` — Main Express entrypoint, CORS, middleware wiring, fail-fast MongoDB guard, static frontend serving
- `backend/package.json` & `backend/.env.example` — Dependencies and safe env template
- `backend/config/mongodb.js` — Mongoose connection to MongoDB Atlas (`smart_employee_db`)
- `backend/config/sqlite.js` — Local SQLite setup (`employee_management.db`), `departments` & `designations` tables with Foreign Keys
- `backend/controllers/departmentController.js` & `backend/routes/departmentRoutes.js` — Parameterized SQLite CRUD (`LEFT JOIN` & `INNER JOIN`)
- `backend/services/reportService.js` — Combines MongoDB aggregations + SQLite counts for the 11 Admin Dashboard metrics
- `backend/controllers/reportController.js` & `backend/routes/reportRoutes.js` — Dashboard, Employee Report, Attendance Report, Performance Report, CSV Stream Export, System Logs
- `backend/middleware/loggerMiddleware.js` — Logs every HTTP request to console and `logs/app.log`
- `backend/middleware/errorMiddleware.js` — Centralized error handler (logs to `logs/error.log`, hides 500 details in production)
- `backend/utils/fileLogger.js` — Callbacks (`fs.appendFile`), Promises/async-await (`fs.promises.appendFile` / `readFile`)
- `backend/utils/csvExporter.js` — `Readable.from()` → `Transform` (`Buffer.from()`) → `.pipe(res)` HTTP Writable stream

### Frontend
- `frontend/admin-dashboard.html` — 11 live KPI cards + 3 Chart.js visualizations
- `frontend/employee-dashboard.html` — Employment profile, quick mark attendance, stats, recent attendance & performance
- `frontend/departments.html` & `frontend/designations.html` — Local SQLite CRUD pages
- `frontend/reports.html` — Employee/Attendance/Performance reports, Streamed CSV download, Logs viewer
- `frontend/css/style.css` — Responsive Bootstrap 5 theme
- `frontend/js/api.js`, `frontend/js/dashboard.js`, `frontend/js/departments.js`, `frontend/js/reports.js`

## API Endpoints
| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| GET | `/api/health` | Public | Express + MongoDB + SQLite health check |
| GET/POST/PUT/DELETE | `/api/departments`, `/api/departments/:id` | Authenticated / Admin | SQLite departments CRUD + `LEFT JOIN` counts |
| GET/POST/PUT/DELETE | `/api/designations`, `/api/designations/:id` | Authenticated / Admin | SQLite designations CRUD + `INNER JOIN` departments |
| GET | `/api/reports/dashboard` | Admin | All 11 KPIs + Chart.js data |
| GET | `/api/reports/employees` | Admin | Employee report |
| GET | `/api/reports/attendance` | Admin | Filtered attendance report + stats |
| GET | `/api/reports/performance` | Admin | Aggregated performance report |
| GET | `/api/reports/export-attendance` | Admin | Streamed CSV download (Readable → Transform → Writable) |
| GET | `/api/reports/logs?type=app\|error` | Admin | Read server log files asynchronously |

## Viva Key Points
- **Dual Database Architecture:** MongoDB Atlas stores main collections (`employees`, `users`, `attendance`, `performances`), while SQLite (`employee_management.db`) demonstrates relational tables, Primary Keys, Foreign Keys, parameterized queries (`?`), and SQL `JOIN`s.
- **Streams & Buffers:** CSV export streams one row at a time via `Readable.pipe(Transform).pipe(res)` using `Buffer.from()`, avoiding loading large reports into memory.
