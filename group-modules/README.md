# Group Module Division (5 Members)

This folder separates the **Smart Employee Management and Performance Tracking System** source code into **5 clean member folders** so each group member can study, submit, and explain their own management module independently.

> **Important:** The live runnable integrated app remains in the parent `backend/` and `frontend/` folders. These subfolders are exact organized copies of each member's module files (no `.env` secrets are copied).

| Member | Folder | Management Module |
| --- | --- | --- |
| **Member 1** | `member-1-employee-management/` | Employee Management (CRUD, search, filter, sort, linked login creation) |
| **Member 2** | `member-2-attendance-management/` | Attendance Management (JWT identity, duplicate prevention, percentage math) |
| **Member 3** | `member-3-performance-management/` | Performance Management (reviews, ratings 1–5, aggregation averages) |
| **Member 4** | `member-4-auth-user-management/` | Authentication, JWT, bcrypt, Role Middleware & User Management |
| **Member 5** | `member-5-dashboard-reports-sqlite/` | Admin Dashboard, Reports, SQLite (`departments`/`designations`), `fs` Logs & CSV Streams |

---

## How to Run the Integrated Application

```powershell
cd ..\backend
npm.cmd start
```

Open http://localhost:5000/login.html in your browser.

For full Postman testing instructions, import `../postman/smart-employee-management.postman_collection.json`.
