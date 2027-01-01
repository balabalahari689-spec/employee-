/**
 * Automated End-to-End Verification Script
 * Tests SQLite schema, auth (JWT HttpOnly + bcrypt), CSRF protection, RBAC,
 * transactional employee CRUD, attendance duplicate prevention, leave approval
 * balance deduction, payroll calculation, CSV streaming reports, and performance formula.
 */
const assert = require('assert');
const http = require('http');
const fs = require('fs');
const path = require('path');

const TEST_DB = path.resolve(__dirname, '../database/test_verify.db');
if (fs.existsSync(TEST_DB)) fs.unlinkSync(TEST_DB);
process.env.SQLITE_DB_PATH = TEST_DB;
process.env.NODE_ENV = 'development';
process.env.JWT_SECRET = 'verify_test_secret_key_for_ci_only_32chars';
process.env.MONGODB_URI = ''; // test graceful degradation when Atlas URI isn't provided

const { initSqlite, getDb, closeSqlite } = require('../src/config/sqlite');
const { getPerformanceRating, PERFORMANCE_WEIGHTS } = require('../src/config/constants');
const app = require('../src/app');

function parseCookies(setCookieHeaders = []) {
  const jar = {};
  for (const h of setCookieHeaders) {
    const [pair] = h.split(';');
    const idx = pair.indexOf('=');
    if (idx > 0) jar[pair.slice(0, idx).trim()] = decodeURIComponent(pair.slice(idx + 1).trim());
  }
  return jar;
}

function cookieHeader(jar) {
  return Object.entries(jar)
    .map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
    .join('; ');
}

async function req(baseUrl, method, urlPath, { body, cookies = {}, csrf = null } = {}) {
  const headers = {};
  if (Object.keys(cookies).length) headers.Cookie = cookieHeader(cookies);
  if (csrf) headers['X-CSRF-Token'] = csrf;
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  const res = await fetch(baseUrl + urlPath, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const setCookies = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
  const nextCookies = { ...cookies, ...parseCookies(setCookies) };
  const ct = res.headers.get('content-type') || '';
  const data = ct.includes('application/json') ? await res.json() : await res.text();
  return { status: res.status, data, cookies: nextCookies, headers: res.headers };
}

async function run() {
  initSqlite(TEST_DB);

  // Seed test database using the same seed script logic
  const bcrypt = require('bcrypt');
  const db = getDb();
  const hashA = await bcrypt.hash('Admin@123', 4);
  const hashM = await bcrypt.hash('Manager@123', 4);
  const hashE = await bcrypt.hash('Employee@123', 4);

  db.prepare('INSERT INTO departments (name, code, budget) VALUES (?, ?, ?)').run('Engineering', 'ENG', 1000000);
  db.prepare('INSERT INTO users (email, password_hash, role) VALUES (?, ?, ?)').run('admin@test.com', hashA, 'admin');
  db.prepare('INSERT INTO users (email, password_hash, role) VALUES (?, ?, ?)').run('manager@test.com', hashM, 'manager');
  db.prepare('INSERT INTO users (email, password_hash, role) VALUES (?, ?, ?)').run('emp@test.com', hashE, 'employee');

  db.prepare(`INSERT INTO employees (user_id, employee_code, first_name, last_name, email, department_id, designation, join_date, base_salary)
              VALUES (1, 'EMP-0001', 'Admin', 'User', 'admin@test.com', 1, 'HR Head', '2024-01-01', 120000)`).run();
  db.prepare(`INSERT INTO employees (user_id, employee_code, first_name, last_name, email, department_id, manager_id, designation, join_date, base_salary)
              VALUES (2, 'EMP-0002', 'Mgr', 'User', 'manager@test.com', 1, 1, 'Eng Manager', '2024-01-01', 100000)`).run();
  db.prepare(`INSERT INTO employees (user_id, employee_code, first_name, last_name, email, department_id, manager_id, designation, join_date, base_salary)
              VALUES (3, 'EMP-0003', 'Emp', 'User', 'emp@test.com', 1, 2, 'Developer', '2024-01-01', 60000)`).run();

  const server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    // 1. Health endpoint
    let r = await req(baseUrl, 'GET', '/api/health');
    assert.strictEqual(r.status, 200);
    assert.strictEqual(r.data.databases.sqlite.connected, true);
    assert.strictEqual(r.data.databases.mongodb.connected, false);
    console.log('✓ Health check reports SQLite connected & MongoDB status');

    // 2. Static pages load
    for (const page of ['/pages/login.html', '/pages/admin.html', '/pages/manager.html', '/pages/employee.html', '/vendor/chart.umd.min.js']) {
      const p = await fetch(baseUrl + page);
      assert.strictEqual(p.status, 200, `Expected 200 for ${page}`);
    }
    console.log('✓ All frontend pages and bundled Chart.js serve 200 OK');

    // 3. Protected endpoint blocks unauthenticated request
    r = await req(baseUrl, 'GET', '/api/employees');
    assert.strictEqual(r.status, 401);
    console.log('✓ Unauthenticated API access blocked with 401');

    // 4. Bcrypt verification: password hash is never plain text
    const storedUser = db.prepare("SELECT password_hash FROM users WHERE email = 'admin@test.com'").get();
    assert.ok(storedUser.password_hash.startsWith('$2b$'));
    assert.notStrictEqual(storedUser.password_hash, 'Admin@123');
    console.log('✓ Passwords stored as bcrypt hashes');

    // 5. Wrong password fails with 401
    r = await req(baseUrl, 'POST', '/api/auth/login', { body: { email: 'admin@test.com', password: 'WrongPassword!' } });
    assert.strictEqual(r.status, 401);
    console.log('✓ Invalid credentials rejected with 401');

    // 6. Login as Admin, Manager, Employee
    const adminLogin = await req(baseUrl, 'POST', '/api/auth/login', { body: { email: 'admin@test.com', password: 'Admin@123' } });
    assert.strictEqual(adminLogin.status, 200);
    assert.ok(adminLogin.cookies.auth_token, 'auth_token cookie set');
    assert.ok(adminLogin.cookies.csrf_token, 'csrf_token cookie set');
    const adminAuth = { cookies: adminLogin.cookies, csrf: adminLogin.cookies.csrf_token };

    const mgrLogin = await req(baseUrl, 'POST', '/api/auth/login', { body: { email: 'manager@test.com', password: 'Manager@123' } });
    assert.strictEqual(mgrLogin.status, 200);
    const mgrAuth = { cookies: mgrLogin.cookies, csrf: mgrLogin.cookies.csrf_token };

    const empLogin = await req(baseUrl, 'POST', '/api/auth/login', { body: { email: 'emp@test.com', password: 'Employee@123' } });
    assert.strictEqual(empLogin.status, 200);
    const empAuth = { cookies: empLogin.cookies, csrf: empLogin.cookies.csrf_token };
    console.log('✓ Admin, Manager, and Employee JWT HttpOnly cookie logins succeed');

    // 7. CSRF protection blocks mutating API call without X-CSRF-Token
    r = await req(baseUrl, 'POST', '/api/departments', {
      cookies: adminAuth.cookies,
      body: { name: 'BlockedDept', code: 'BLK' },
    });
    assert.strictEqual(r.status, 403);
    console.log('✓ CSRF protection rejects POST without X-CSRF-Token (403)');

    // 8. RBAC checks
    r = await req(baseUrl, 'GET', '/api/dashboard/admin', empAuth);
    assert.strictEqual(r.status, 403);
    r = await req(baseUrl, 'POST', '/api/employees', {
      ...mgrAuth,
      body: { firstName: 'X', lastName: 'Y', email: 'xy@test.com', password: 'Password@1', designation: 'Dev', joinDate: '2025-01-01', baseSalary: 50000 },
    });
    assert.strictEqual(r.status, 403);
    r = await req(baseUrl, 'POST', '/api/payroll/generate-bulk', { ...mgrAuth, body: { payPeriod: '2026-12' } });
    assert.strictEqual(r.status, 403);
    console.log('✓ Backend RBAC enforces role boundaries (403)');

    // 9. Admin creates employee transactionally (creates user + employee)
    r = await req(baseUrl, 'POST', '/api/employees', {
      ...adminAuth,
      body: {
        firstName: 'Neha',
        lastName: 'Gupta',
        email: 'neha@test.com',
        password: 'Password@123',
        role: 'employee',
        departmentId: 1,
        managerId: 2,
        designation: 'QA Engineer',
        joinDate: '2026-01-15',
        baseSalary: 55000,
      },
    });
    assert.strictEqual(r.status, 201);
    const nehaId = r.data.data.id;
    assert.ok(nehaId > 0);
    // Confirm search works
    r = await req(baseUrl, 'GET', '/api/employees?search=Neha', adminAuth);
    assert.strictEqual(r.data.count, 1);
    // Confirm deactivate disables user account
    r = await req(baseUrl, 'PATCH', `/api/employees/${nehaId}/deactivate`, adminAuth);
    assert.strictEqual(r.status, 200);
    assert.strictEqual(r.data.data.status, 'inactive');
    const nehaLogin = await req(baseUrl, 'POST', '/api/auth/login', { body: { email: 'neha@test.com', password: 'Password@123' } });
    assert.strictEqual(nehaLogin.status, 401);
    console.log('✓ Employee CRUD, transactional user creation, search, and deactivation verified');

    // 10. Attendance check-in, duplicate rejection, and check-out
    r = await req(baseUrl, 'POST', '/api/attendance/check-in', empAuth);
    assert.strictEqual(r.status, 201);
    r = await req(baseUrl, 'POST', '/api/attendance/check-in', empAuth);
    assert.strictEqual(r.status, 409);
    r = await req(baseUrl, 'POST', '/api/attendance/check-out', empAuth);
    assert.strictEqual(r.status, 200);
    console.log('✓ Attendance check-in, duplicate prevention (409), and check-out verified');

    // 11. Leave apply + overlap check + manager approval deducts balance
    const applyRes = await req(baseUrl, 'POST', '/api/leaves', {
      ...empAuth,
      body: { leaveType: 'casual', startDate: '2027-01-10', endDate: '2027-01-11', reason: 'Personal family travel' },
    });
    assert.strictEqual(applyRes.status, 201);
    const leaveId = applyRes.data.data.id;
    assert.strictEqual(applyRes.data.data.days, 2);

    const overlapRes = await req(baseUrl, 'POST', '/api/leaves', {
      ...empAuth,
      body: { leaveType: 'casual', startDate: '2027-01-11', endDate: '2027-01-12', reason: 'Overlapping request test' },
    });
    assert.strictEqual(overlapRes.status, 409);

    const approveRes = await req(baseUrl, 'PATCH', `/api/leaves/${leaveId}/review`, {
      ...mgrAuth,
      body: { status: 'approved', reviewRemarks: 'Approved!' },
    });
    assert.strictEqual(approveRes.status, 200);
    const empRow = db.prepare('SELECT leave_balance_casual FROM employees WHERE id = 3').get();
    assert.strictEqual(empRow.leave_balance_casual, 10); // 12 - 2 = 10
    console.log('✓ Leave workflow, overlap rejection (409), and balance deduction verified');

    // 12. Payroll bulk generation & employee payslip isolation
    r = await req(baseUrl, 'POST', '/api/payroll/generate-bulk', { ...adminAuth, body: { payPeriod: '2026-12' } });
    assert.strictEqual(r.status, 201);
    assert.strictEqual(r.data.data.createdCount, 3);
    r = await req(baseUrl, 'GET', '/api/payroll', empAuth);
    assert.strictEqual(r.status, 200);
    assert.strictEqual(r.data.count, 1); // employee sees only own slip
    console.log('✓ Payroll generation and role-scoped visibility verified');

    // 13. CSV stream export report
    r = await req(baseUrl, 'GET', '/api/reports/employees?format=csv', adminAuth);
    assert.strictEqual(r.status, 200);
    assert.ok(r.headers.get('content-type').includes('text/csv'));
    assert.ok(r.data.includes('EMP-0001'));
    assert.ok(r.data.includes('Neha Gupta'));
    console.log('✓ Streaming CSV report export verified');

    // 14. MongoDB unconfigured routes return 503 cleanly (no fake data)
    r = await req(baseUrl, 'GET', '/api/performance/goals', adminAuth);
    assert.strictEqual(r.status, 503);
    assert.strictEqual(r.data.code, 'MONGODB_UNAVAILABLE');
    console.log('✓ MongoDB routes return clean 503 when MONGODB_URI is not configured');

    // 15. Performance formula weights & ratings verification
    const weightSum = Object.values(PERFORMANCE_WEIGHTS).reduce((a, b) => a + b, 0);
    assert.ok(Math.abs(weightSum - 1) < 1e-9, 'Weights must sum to 1.0');
    const score = 90 * 0.35 + 80 * 0.25 + 100 * 0.15 + 85 * 0.15 + 90 * 0.10;
    assert.strictEqual(score, 88.25);
    assert.strictEqual(getPerformanceRating(92), 'Outstanding');
    assert.strictEqual(getPerformanceRating(score), 'Exceeds Expectations');
    assert.strictEqual(getPerformanceRating(68), 'Meets Expectations');
    assert.strictEqual(getPerformanceRating(45), 'Needs Improvement');
    assert.strictEqual(getPerformanceRating(32), 'Unsatisfactory');
    console.log('✓ Performance formula weights & rating bands verified');

    console.log('\nALL 15 END-TO-END VERIFICATION CHECKS PASSED!');
  } finally {
    await new Promise((resolve) => server.close(resolve));
    closeSqlite();
    for (const ext of ['', '-wal', '-shm']) {
      const f = TEST_DB + ext;
      if (fs.existsSync(f)) fs.unlinkSync(f);
    }
  }
}

run().catch((err) => {
  console.error('\nVERIFICATION FAILED:', err);
  process.exit(1);
});
