# Member 4: Authentication & User Management Module

## Responsibility
Complete authentication, authorization, input validation, NoSQL injection protection, and Admin user account management using **bcryptjs**, **JWT**, **HttpOnly cookies**, and Express middleware.

## Files Included
### Backend
- `backend/models/User.js` — Mongoose schema (`password` uses `select: false` so hashes are never returned accidentally)
- `backend/controllers/authController.js` — `registerUser` (employee only), `loginUser`, `logoutUser`, `getCurrentUser`, `changePassword`, `updateOwnProfile`
- `backend/controllers/userController.js` — Admin User Management CRUD (`getAllUsers`, `createUser`, `updateUser`, `deleteUser`)
- `backend/routes/authRoutes.js` — `/api/auth/*` endpoints
- `backend/routes/userRoutes.js` — `/api/users/*` Admin-only endpoints
- `backend/middleware/authMiddleware.js` — Verifies JWT from `Authorization: Bearer <token>` OR HttpOnly cookie `sem_token`
- `backend/middleware/roleMiddleware.js` — `authorizeAdmin`, `authorizeEmployee`, `authorizeRoles`
- `backend/middleware/validationMiddleware.js` — Request validation + `sanitizeRequest` (NoSQL injection protection)

### Frontend
- `frontend/index.html` — Role-based redirect landing page
- `frontend/login.html` — Login form with live server/MongoDB/SQLite health badges
- `frontend/users.html` — Admin User Management UI (create, assign role, link employee, activate/deactivate, reset password, delete)
- `frontend/profile.html` — Own profile view/update and password change form
- `frontend/js/auth.js`, `frontend/js/users.js`, `frontend/js/profile.js`

## API Endpoints
| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| POST | `/api/auth/login` | Public | Verify password with bcrypt, issue JWT + HttpOnly cookie |
| POST | `/api/auth/register` | Admin | Register employee login account only (blocks admin role) |
| POST | `/api/auth/logout` | Public | Clear HttpOnly auth cookie |
| GET | `/api/auth/me` | Authenticated | Current user + linked employee profile |
| PUT | `/api/auth/change-password` | Authenticated | Secure password change |
| PUT | `/api/auth/profile` | Authenticated | Update permitted own profile fields |
| GET/POST/PUT/DELETE | `/api/users`, `/api/users/:id` | Admin | Manage user accounts and employee ObjectId links |

## Viva Key Points
- Passwords are always hashed with `bcryptjs` (`genSalt(10)` + `hash()`) and verified with `bcrypt.compare()`.
- JWT works via **both** HttpOnly `SameSite=Lax` cookie (browser) and `Authorization: Bearer <token>` (Postman).
- `sanitizeRequest` strips keys starting with `$` or containing `.` to stop NoSQL operator injection.
