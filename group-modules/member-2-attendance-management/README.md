# Member 2: Attendance Management Module

## Responsibility
Daily employee attendance tracking stored in MongoDB Atlas (`smart_employee_db.attendance`), including strict JWT identity verification, duplicate prevention, timezone-safe date handling, personal history, admin management, and attendance percentage calculation.

## Files Included
### Backend
- `backend/models/Attendance.js` — Mongoose schema bound to Atlas's singular `attendance` collection with unique compound index `{ employeeId: 1, attendanceDate: 1 }`
- `backend/services/attendanceService.js` — `getLocalDateString()`, `toAttendanceDateObject()`, `formatAttendanceDate()`, `getLocalTimeString()`, `calculateAttendanceStats()`
- `backend/controllers/attendanceController.js` — `markAttendance`, `createAttendanceByAdmin`, `getAllAttendance`, `getMyAttendance`, `getAttendanceSummary`, `getAttendanceById`, `updateAttendance`
- `backend/routes/attendanceRoutes.js` — Route definitions (static routes `/mark`, `/my-attendance`, `/summary` placed **before** dynamic `/:id`)

### Frontend
- `frontend/attendance.html` — Admin attendance management (daily summary cards, manual entry, filters, edit modal)
- `frontend/my-attendance.html` — Employee self-service Mark Attendance page + stats + history table
- `frontend/js/attendance.js` — `fetch()` logic for both admin and employee attendance views

## API Endpoints
| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| POST | `/api/attendance/mark` | Employee | Mark own attendance for today (uses JWT `req.user.employeeId`) |
| POST | `/api/attendance` | Admin | Manually add attendance record |
| GET | `/api/attendance` | Admin | List all records (filter by employee, department, date/range, status) |
| GET | `/api/attendance/my-attendance` | Employee | Personal history + total present/absent/leave + percentage |
| GET | `/api/attendance/summary` | Admin | Daily attendance summary counts |
| GET | `/api/attendance/:id` | Admin / Owner | View one attendance record |
| PUT | `/api/attendance/:id` | Admin | Update status or remarks |

## Viva Key Points
- **Identity Security:** `markAttendance` ALWAYS gets `employeeId` from `req.user.employeeId` (verified JWT), never from `req.body`.
- **Two-layer Duplicate Prevention:** Application check (`findOne` returning `409 Conflict`) + MongoDB unique compound index `{ employeeId: 1, attendanceDate: 1 }`.
- **Attendance Percentage Formula:** `(Present Days / (Present Days + Absent Days)) × 100`.
- **Timezone Safety:** Dates are normalized to UTC midnight representing the local calendar day (`YYYY-MM-DD`).
