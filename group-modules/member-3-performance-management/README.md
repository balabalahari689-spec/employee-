# Member 3: Performance Management Module

## Responsibility
Employee task performance reviews stored in MongoDB Atlas (`smart_employee_db.performances`), including task completion percentages (`0–100`), ratings (`1–5`), manager feedback, search/filtering/sorting, and MongoDB aggregation for average scores.

## Files Included
### Backend
- `backend/models/Performance.js` — Mongoose schema referencing `Employee` (`employeeId`) and `User` (`reviewedBy`)
- `backend/controllers/performanceController.js` — `createPerformance`, `getAllPerformance`, `getMyPerformance`, `getPerformanceById`, `updatePerformance`, `deletePerformance`
- `backend/routes/performanceRoutes.js` — Express routes (static `/my-performance` placed **before** `/:id`)

### Frontend
- `frontend/performance.html` — Admin add/edit/delete reviews, summary cards, search/filter/sort
- `frontend/my-performance.html` — Employee personal ratings, feedback, average score, history
- `frontend/js/performance.js` — `fetch()` integration and form handling

## API Endpoints
| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| POST | `/api/performance` | Admin | Add a performance review |
| GET | `/api/performance` | Admin | List with `?search=&employeeId=&rating=&sortBy=&order=` |
| GET | `/api/performance/my-performance` | Employee | Personal reviews + aggregated average rating & completion |
| GET | `/api/performance/:id` | Admin / Owner | View one review |
| PUT | `/api/performance/:id` | Admin | Update review details |
| DELETE | `/api/performance/:id` | Admin | Delete review |

## Viva Key Points
- **Mongoose Aggregation:** `getMyPerformance` uses `$match` + `$group` with `$avg` to compute average rating and completion percentage directly inside MongoDB.
- **Validation:** `completionPercentage` is restricted to `0–100` and `rating` is restricted to `1–5` at both middleware and Mongoose schema levels.
- **Access Control:** Only Admin can create, edit, or delete reviews; employees can only view their own reviews.
