const bcrypt = require('bcrypt');
const config = require('../src/config/env');
const { initSqlite, getDb, closeSqlite } = require('../src/config/sqlite');
const { connectMongoDB, isMongoReady, disconnectMongoDB } = require('../src/config/mongo');
const Goal = require('../src/models/Goal');
const KpiLog = require('../src/models/KpiLog');
const Feedback = require('../src/models/Feedback');
const PerformanceReview = require('../src/models/PerformanceReview');
const performanceService = require('../src/services/performanceService');
const { currentQuarterPeriod, currentMonthISO } = require('../src/utils/dates');

function dateDaysAgo(daysAgo) {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

async function seedSQLite() {
  initSqlite(config.sqliteDbPath);
  const db = getDb();

  const existingUsers = db.prepare('SELECT COUNT(*) AS c FROM users').get().c;
  if (existingUsers > 0) {
    console.log(`[SEED] SQLite already contains ${existingUsers} users. Skipping SQLite seed.`);
    return db.prepare('SELECT * FROM employees ORDER BY id ASC').all();
  }

  console.log('[SEED] Populating SQLite database...');

  const departments = [
    { name: 'Engineering', code: 'ENG', description: 'Platform engineering, backend APIs, and frontend systems', budget: 4500000 },
    { name: 'Product', code: 'PRD', description: 'Product strategy, UX research, and roadmap delivery', budget: 1800000 },
    { name: 'Human Resources', code: 'HR', description: 'Talent acquisition, people operations, and compliance', budget: 1200000 },
    { name: 'Finance', code: 'FIN', description: 'Payroll, accounting, budgeting, and audits', budget: 1500000 },
    { name: 'Marketing', code: 'MKT', description: 'Brand growth, campaigns, and customer communications', budget: 1400000 },
  ];

  const insertDept = db.prepare('INSERT INTO departments (name, code, description, budget) VALUES (?, ?, ?, ?)');
  const deptIds = {};
  for (const d of departments) {
    const info = insertDept.run(d.name, d.code, d.description, d.budget);
    deptIds[d.code] = Number(info.lastInsertRowid);
  }

  const hashAdmin = await bcrypt.hash('Admin@123', 10);
  const hashManager = await bcrypt.hash('Manager@123', 10);
  const hashEmployee = await bcrypt.hash('Employee@123', 10);

  const insertUser = db.prepare('INSERT INTO users (email, password_hash, role, is_active) VALUES (?, ?, ?, 1)');
  const insertEmp = db.prepare(`
    INSERT INTO employees (
      user_id, employee_code, first_name, last_name, email, phone,
      department_id, manager_id, designation, employment_type, join_date,
      address, base_salary, status, leave_balance_casual, leave_balance_sick, leave_balance_earned
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'full_time', ?, ?, ?, ?, ?, ?, ?)
  `);

  const empSpecs = [
    { code: 'EMP-0001', first: 'Ananya', last: 'Sharma', email: 'admin@smarthrms.com', role: 'admin', hash: hashAdmin, phone: '9876543201', dept: 'HR', mgr: null, desig: 'VP - People Operations', join: '2022-03-15', addr: 'Bengaluru, Karnataka', salary: 145000, status: 'active' },
    { code: 'EMP-0002', first: 'Rohan', last: 'Verma', email: 'manager@smarthrms.com', role: 'manager', hash: hashManager, phone: '9876543202', dept: 'ENG', mgr: 1, desig: 'Engineering Manager', join: '2022-06-01', addr: 'Hyderabad, Telangana', salary: 128000, status: 'active' },
    { code: 'EMP-0003', first: 'Priya', last: 'Nair', email: 'employee@smarthrms.com', role: 'employee', hash: hashEmployee, phone: '9876543203', dept: 'ENG', mgr: 2, desig: 'Senior Backend Developer', join: '2023-01-10', addr: 'Kochi, Kerala', salary: 88000, status: 'active' },
    { code: 'EMP-0004', first: 'Arjun', last: 'Mehta', email: 'arjun.mehta@smarthrms.com', role: 'employee', hash: hashEmployee, phone: '9876543204', dept: 'ENG', mgr: 2, desig: 'Full-Stack Developer', join: '2023-04-12', addr: 'Pune, Maharashtra', salary: 76000, status: 'active' },
    { code: 'EMP-0005', first: 'Sneha', last: 'Kulkarni', email: 'sneha.kulkarni@smarthrms.com', role: 'employee', hash: hashEmployee, phone: '9876543205', dept: 'ENG', mgr: 2, desig: 'QA Automation Engineer', join: '2023-08-22', addr: 'Mumbai, Maharashtra', salary: 68000, status: 'active' },
    { code: 'EMP-0006', first: 'Karthik', last: 'Reddy', email: 'karthik.reddy@smarthrms.com', role: 'employee', hash: hashEmployee, phone: '9876543206', dept: 'ENG', mgr: 2, desig: 'Cloud & DevOps Engineer', join: '2024-02-05', addr: 'Chennai, Tamil Nadu', salary: 82000, status: 'active' },
    { code: 'EMP-0007', first: 'Meera', last: 'Iyer', email: 'meera.iyer@smarthrms.com', role: 'manager', hash: hashManager, phone: '9876543207', dept: 'PRD', mgr: 1, desig: 'Product Lead', join: '2022-09-18', addr: 'Bengaluru, Karnataka', salary: 118000, status: 'active' },
    { code: 'EMP-0008', first: 'Vikram', last: 'Patel', email: 'vikram.patel@smarthrms.com', role: 'employee', hash: hashEmployee, phone: '9876543208', dept: 'PRD', mgr: 7, desig: 'UI/UX Designer', join: '2023-07-03', addr: 'Ahmedabad, Gujarat', salary: 72000, status: 'active' },
    { code: 'EMP-0009', first: 'Divya', last: 'Menon', email: 'divya.menon@smarthrms.com', role: 'employee', hash: hashEmployee, phone: '9876543209', dept: 'FIN', mgr: 1, desig: 'Senior Financial Analyst', join: '2023-02-14', addr: 'Delhi, NCR', salary: 79000, status: 'active' },
    { code: 'EMP-0010', first: 'Siddharth', last: 'Joshi', email: 'siddharth.joshi@smarthrms.com', role: 'employee', hash: hashEmployee, phone: '9876543210', dept: 'MKT', mgr: 1, desig: 'Growth Marketing Specialist', join: '2024-01-08', addr: 'Jaipur, Rajasthan', salary: 62000, status: 'active' },
  ];

  const tx = db.transaction(() => {
    for (const s of empSpecs) {
      const u = insertUser.run(s.email, s.hash, s.role);
      insertEmp.run(
        u.lastInsertRowid,
        s.code,
        s.first,
        s.last,
        s.email,
        s.phone,
        deptIds[s.dept],
        s.mgr,
        s.desig,
        s.join,
        s.addr,
        s.salary,
        s.status,
        12,
        10,
        15
      );
    }

    // Link department heads
    db.prepare('UPDATE departments SET head_employee_id = ? WHERE code = ?').run(1, 'HR');
    db.prepare('UPDATE departments SET head_employee_id = ? WHERE code = ?').run(2, 'ENG');
    db.prepare('UPDATE departments SET head_employee_id = ? WHERE code = ?').run(7, 'PRD');

    // Seed 14 days of attendance for all employees
    const insertAtt = db.prepare(`
      INSERT OR IGNORE INTO attendance (employee_id, date, status, check_in, check_out, work_hours, notes, marked_by_user_id)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (let empId = 1; empId <= empSpecs.length; empId++) {
      for (let d = 13; d >= 0; d--) {
        const dt = dateDaysAgo(d);
        const dayOfWeek = new Date(`${dt}T00:00:00Z`).getUTCDay();
        if (dayOfWeek === 0 || dayOfWeek === 6) continue; // skip weekends

        let status = 'present';
        let checkIn = '09:05';
        let checkOut = '18:05';
        let hours = 9;
        let note = 'Regular workday';

        const hash = (empId * 7 + d * 13) % 20;
        if (hash === 0) {
          status = 'absent';
          checkIn = null;
          checkOut = null;
          hours = 0;
          note = 'Unplanned absence';
        } else if (hash === 1 || hash === 2) {
          status = 'late';
          checkIn = '09:50';
          checkOut = '18:30';
          hours = 8.67;
          note = 'Traffic delay';
        } else if (hash === 3) {
          status = 'half_day';
          checkIn = '09:10';
          checkOut = '13:15';
          hours = 4.08;
          note = 'Half-day approved';
        }

        // Leave today unchecked for employee@smarthrms.com (id=3) so Check-In button can be demonstrated
        if (d === 0 && empId === 3) continue;

        insertAtt.run(empId, dt, status, checkIn, checkOut, hours, note, 2);
      }
    }

    // Seed leave requests
    const insertLeave = db.prepare(`
      INSERT INTO leave_requests (employee_id, leave_type, start_date, end_date, days, reason, status, reviewed_by_user_id, review_remarks, reviewed_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    insertLeave.run(3, 'casual', dateDaysAgo(-5), dateDaysAgo(-4), 2, 'Family function out of town', 'pending', null, '', null);
    insertLeave.run(4, 'sick', dateDaysAgo(-2), dateDaysAgo(-2), 1, 'Doctor appointment and rest', 'pending', null, '', null);
    insertLeave.run(5, 'earned', dateDaysAgo(10), dateDaysAgo(8), 3, 'Planned vacation trip', 'approved', 2, 'Enjoy your break!', new Date().toISOString());
    insertLeave.run(6, 'casual', dateDaysAgo(-7), dateDaysAgo(-6), 2, 'Personal commitments', 'pending', null, '', null);
    insertLeave.run(8, 'sick', dateDaysAgo(15), dateDaysAgo(14), 2, 'Viral fever recovery', 'approved', 7, 'Take care', new Date().toISOString());
    insertLeave.run(10, 'casual', dateDaysAgo(6), dateDaysAgo(6), 1, 'Home maintenance work', 'rejected', 1, 'Campaign launch date conflict', new Date().toISOString());

    // Seed payroll for current month
    const period = currentMonthISO();
    const insertPay = db.prepare(`
      INSERT INTO payroll (
        employee_id, pay_period, basic_salary, hra, allowances, bonus,
        tax_deduction, pf_deduction, other_deductions, unpaid_leave_deduction,
        gross_salary, total_deductions, net_salary, status, payment_date, payment_method, notes, generated_by_user_id
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?, ?, ?, ?, ?, 'bank_transfer', ?, 1)
    `);
    for (let i = 0; i < empSpecs.length; i++) {
      const s = empSpecs[i];
      const basic = Math.round(s.salary * 0.6 * 100) / 100;
      const hra = Math.round(s.salary * 0.25 * 100) / 100;
      const allowances = Math.round(s.salary * 0.15 * 100) / 100;
      const bonus = i === 2 || i === 5 ? 5000 : 0;
      const gross = Math.round((basic + hra + allowances + bonus) * 100) / 100;
      const pf = Math.round(basic * 0.12 * 100) / 100;
      const tax = Math.round((basic + hra + allowances) * 0.08 * 100) / 100;
      const deductions = Math.round((pf + tax) * 100) / 100;
      const net = Math.round((gross - deductions) * 100) / 100;
      insertPay.run(i + 1, period, basic, hra, allowances, bonus, tax, pf, gross, deductions, net, i < 6 ? 'paid' : 'processed', i < 6 ? dateDaysAgo(1) : null, `Payroll for ${period}`);
    }
  });

  tx();
  console.log('[SEED] SQLite seeded with 5 departments, 10 employees, 14-day attendance, leaves, and payroll.');
  return db.prepare('SELECT * FROM employees ORDER BY id ASC').all();
}

async function seedMongoDB(employees) {
  await connectMongoDB();
  if (!isMongoReady()) {
    console.log('[SEED] MongoDB not connected. Set MONGODB_URI in .env and re-run `npm run seed` to populate MongoDB collections.');
    return;
  }

  const existingGoals = await Goal.countDocuments();
  if (existingGoals > 0) {
    console.log(`[SEED] MongoDB already contains ${existingGoals} goals. Skipping MongoDB seed.`);
    return;
  }

  const period = currentQuarterPeriod();
  const byId = new Map(employees.map((e) => [e.id, e]));
  const actor = { id: 2, fullName: 'Rohan Verma', email: 'manager@smarthrms.com', role: 'manager' };

  const teamSamples = [
    { empId: 3, goalTitle: 'Migrate Auth API to HttpOnly JWT', current: 95, target: 100, cat: 'delivery', kpi: 'API Latency (p95)', kpiActual: 92, kpiTarget: 100, rating: 4.8, learn: 92, remarks: 'Consistently delivers secure, well-tested backend services ahead of schedule.' },
    { empId: 4, goalTitle: 'Build Responsive Dashboard Modules', current: 82, target: 100, cat: 'quality', kpi: 'Sprint Velocity Completion', kpiActual: 84, kpiTarget: 100, rating: 4.2, learn: 80, remarks: 'Strong frontend execution with reliable sprint predictability.' },
    { empId: 5, goalTitle: 'Automate Regression Test Suite', current: 78, target: 100, cat: 'quality', kpi: 'Automated Test Coverage', kpiActual: 76, kpiTarget: 100, rating: 4.0, learn: 78, remarks: 'Steady progress increasing automated coverage across core modules.' },
    { empId: 6, goalTitle: 'CI/CD Pipeline Container Optimization', current: 90, target: 100, cat: 'innovation', kpi: 'Deployment Success Rate', kpiActual: 96, kpiTarget: 100, rating: 4.6, learn: 90, remarks: 'Proactively reduced deployment times and improved reliability.' },
    { empId: 8, goalTitle: 'Revamp Design System Components', current: 72, target: 100, cat: 'collaboration', kpi: 'UX Review Turnaround', kpiActual: 74, kpiTarget: 100, rating: 3.9, learn: 75, remarks: 'Collaborates effectively with engineering to polish user journeys.' },
  ];

  for (const s of teamSamples) {
    const emp = byId.get(s.empId);
    if (!emp) continue;
    const fullName = `${emp.first_name} ${emp.last_name}`;

    await Goal.create({
      employeeId: emp.id,
      employeeName: fullName,
      title: s.goalTitle,
      description: `Quarterly objective assigned for ${period}`,
      category: s.cat,
      targetValue: s.target,
      currentValue: s.current,
      unit: '%',
      weight: 100,
      priority: 'high',
      dueDate: dateDaysAgo(-30),
      period,
      assignedByUserId: actor.id,
      assignedByName: actor.fullName,
    });

    await KpiLog.create({
      employeeId: emp.id,
      employeeName: fullName,
      metricName: s.kpi,
      category: 'productivity',
      targetValue: s.kpiTarget,
      actualValue: s.kpiActual,
      unit: '%',
      period,
      recordedDate: dateDaysAgo(1),
      notes: 'Quarterly KPI benchmark review',
      recordedByUserId: actor.id,
      recordedByName: actor.fullName,
    });

    await Feedback.create({
      employeeId: emp.id,
      employeeName: fullName,
      fromUserId: actor.id,
      fromName: actor.fullName,
      feedbackType: 'manager',
      rating: s.rating,
      learningScore: s.learn,
      period,
      comments: s.remarks,
      strengths: 'Ownership, communication, technical rigor',
      improvements: 'Continue mentoring peers and documenting architecture decisions',
    });

    await performanceService.calculateAndSaveReview(
      { employeeId: emp.id, period, remarks: s.remarks },
      actor
    );
  }

  console.log('[SEED] MongoDB populated with goals, KPI logs, feedback, and calculated performance reviews.');
}

async function run() {
  try {
    const employees = await seedSQLite();
    await seedMongoDB(employees);
  } finally {
    closeSqlite();
    await disconnectMongoDB();
  }
}

run().catch((err) => {
  console.error('[SEED ERROR]', err);
  process.exit(1);
});
