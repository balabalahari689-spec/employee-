# Member 1: Employee Management Module

## Responsibility
Full CRUD management for employee records stored in MongoDB Atlas (`smart_employee_db.employees`), including searching by name, filtering by department and status, sorting, viewing/editing details, soft deactivation, permanent deletion, and optionally creating a linked `User` login account.

## Files Included
### Backend
- `backend/models/Employee.js` — Mongoose schema (`employeeCode`, `fullName`, `email`, `phone`, `department`, `designation`, `joiningDate`, `salary`, `status`, `createdAt`)
- `backend/controllers/employeeController.js` — `createEmployee`, `getAllEmployees`, `getEmployeeById`, `updateEmployee`, `deleteEmployee`
- `backend/routes/employeeRoutes.js` — Express REST routes protected by JWT and Admin role checks

### Frontend
- `frontend/employees.html` — Directory table with search, department/status filters, and sorting
- `frontend/add-employee.html` — Add employee form (loads SQLite departments & designations) + optional login creation checkbox
- `frontend/employee-details.html` — View and update an individual employee record
- `frontend/js/employees.js` — `fetch()` API calls, filters, deactivate/delete confirmations

## API Endpoints
| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| POST | `/api/employees` | Admin | Add employee (and optional linked login account) |
| GET | `/api/employees` | Admin | List with `?search=&department=&status=&sortBy=&order=` |
| GET | `/api/employees/:id` | Admin / Owner | View one employee (employees can only view themselves) |
| PUT | `/api/employees/:id` | Admin | Update employee details (syncs linked `User`) |
| DELETE | `/api/employees/:id` | Admin | Delete permanently (or `?mode=deactivate` to deactivate) |

## Viva Key Points
- Case-insensitive search uses MongoDB regex: `{ fullName: { $regex: search, $options: "i" } }`.
- If `createLogin: true` fails while creating the `User`, the newly created `Employee` document is rolled back so no orphan record stays in MongoDB.
- Deactivating an employee sets `Employee.status = "Inactive"` and linked `User.isActive = false`.
