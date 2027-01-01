const { getDb } = require('../config/sqlite');
const { NotFoundError, ConflictError } = require('../utils/errors');
const { ensureEmployeeExists } = require('./employeeService');

function mapPayroll(row) {
  if (!row) return null;
  return {
    id: row.id,
    employeeId: row.employee_id,
    employeeCode: row.employee_code,
    employeeName: `${row.first_name} ${row.last_name}`,
    designation: row.designation || '',
    departmentName: row.department_name || 'Unassigned',
    payPeriod: row.pay_period,
    basicSalary: Number(row.basic_salary),
    hra: Number(row.hra),
    allowances: Number(row.allowances),
    bonus: Number(row.bonus),
    taxDeduction: Number(row.tax_deduction),
    pfDeduction: Number(row.pf_deduction),
    otherDeductions: Number(row.other_deductions),
    unpaidLeaveDeduction: Number(row.unpaid_leave_deduction),
    grossSalary: Number(row.gross_salary),
    totalDeductions: Number(row.total_deductions),
    netSalary: Number(row.net_salary),
    status: row.status,
    paymentDate: row.payment_date || '',
    paymentMethod: row.payment_method || 'bank_transfer',
    notes: row.notes || '',
    createdAt: row.created_at,
  };
}

function round2(n) {
  return Math.round((Number(n) || 0) * 100) / 100;
}

function computeTotals(fields) {
  const gross = round2(fields.basicSalary + fields.hra + fields.allowances + fields.bonus);
  const deductions = round2(
    fields.taxDeduction + fields.pfDeduction + fields.otherDeductions + fields.unpaidLeaveDeduction
  );
  const net = round2(Math.max(0, gross - deductions));
  return { gross, deductions, net };
}

function calculateUnpaidLeaveDays(employeeId, payPeriod) {
  const db = getDb();
  const row = db
    .prepare(
      `SELECT COALESCE(SUM(days), 0) AS days
       FROM leave_requests
       WHERE employee_id = ? AND leave_type = 'unpaid' AND status = 'approved'
         AND (start_date LIKE ? OR end_date LIKE ?)`
    )
    .get(Number(employeeId), `${payPeriod}%`, `${payPeriod}%`);
  return Number(row?.days || 0);
}

function getPayrollById(id) {
  const db = getDb();
  const row = db
    .prepare(
      `SELECT p.*, e.employee_code, e.first_name, e.last_name, e.designation, d.name AS department_name
       FROM payroll p
       INNER JOIN employees e ON e.id = p.employee_id
       LEFT JOIN departments d ON d.id = e.department_id
       WHERE p.id = ?`
    )
    .get(Number(id));
  if (!row) throw new NotFoundError('Payroll record not found.');
  return mapPayroll(row);
}

function createPayroll(payload, generatedByUserId) {
  const db = getDb();
  const employee = ensureEmployeeExists(payload.employeeId);

  const existing = db
    .prepare('SELECT id FROM payroll WHERE employee_id = ? AND pay_period = ?')
    .get(employee.id, payload.payPeriod);
  if (existing) {
    throw new ConflictError(`Payroll for ${employee.fullName} in ${payload.payPeriod} already exists.`);
  }

  const basicSalary = payload.basicSalary !== undefined ? round2(payload.basicSalary) : round2(employee.baseSalary * 0.6);
  const hra = payload.hra !== undefined ? round2(payload.hra) : round2(employee.baseSalary * 0.25);
  const allowances = payload.allowances !== undefined ? round2(payload.allowances) : round2(employee.baseSalary * 0.15);
  const bonus = round2(payload.bonus || 0);
  const pfDeduction = payload.pfDeduction !== undefined ? round2(payload.pfDeduction) : round2(basicSalary * 0.12);
  const taxDeduction = payload.taxDeduction !== undefined ? round2(payload.taxDeduction) : round2((basicSalary + hra + allowances) * 0.08);
  const otherDeductions = round2(payload.otherDeductions || 0);
  const unpaidDays = calculateUnpaidLeaveDays(employee.id, payload.payPeriod);
  const unpaidLeaveDeduction = round2((employee.baseSalary / 30) * unpaidDays);

  const { gross, deductions, net } = computeTotals({
    basicSalary,
    hra,
    allowances,
    bonus,
    taxDeduction,
    pfDeduction,
    otherDeductions,
    unpaidLeaveDeduction,
  });

  const info = db
    .prepare(
      `INSERT INTO payroll (
        employee_id, pay_period, basic_salary, hra, allowances, bonus,
        tax_deduction, pf_deduction, other_deductions, unpaid_leave_deduction,
        gross_salary, total_deductions, net_salary, status, payment_date,
        payment_method, notes, generated_by_user_id
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      employee.id,
      payload.payPeriod,
      basicSalary,
      hra,
      allowances,
      bonus,
      taxDeduction,
      pfDeduction,
      otherDeductions,
      unpaidLeaveDeduction,
      gross,
      deductions,
      net,
      payload.status || 'processed',
      payload.paymentDate || null,
      payload.paymentMethod || 'bank_transfer',
      (payload.notes || '').trim(),
      generatedByUserId || null
    );

  return getPayrollById(info.lastInsertRowid);
}

function updatePayroll(id, payload) {
  const db = getDb();
  const current = getPayrollById(id);

  const fields = {
    basicSalary: payload.basicSalary !== undefined ? round2(payload.basicSalary) : current.basicSalary,
    hra: payload.hra !== undefined ? round2(payload.hra) : current.hra,
    allowances: payload.allowances !== undefined ? round2(payload.allowances) : current.allowances,
    bonus: payload.bonus !== undefined ? round2(payload.bonus) : current.bonus,
    taxDeduction: payload.taxDeduction !== undefined ? round2(payload.taxDeduction) : current.taxDeduction,
    pfDeduction: payload.pfDeduction !== undefined ? round2(payload.pfDeduction) : current.pfDeduction,
    otherDeductions: payload.otherDeductions !== undefined ? round2(payload.otherDeductions) : current.otherDeductions,
    unpaidLeaveDeduction:
      payload.unpaidLeaveDeduction !== undefined
        ? round2(payload.unpaidLeaveDeduction)
        : current.unpaidLeaveDeduction,
  };
  const { gross, deductions, net } = computeTotals(fields);

  db.prepare(
    `UPDATE payroll
     SET basic_salary = ?, hra = ?, allowances = ?, bonus = ?,
         tax_deduction = ?, pf_deduction = ?, other_deductions = ?, unpaid_leave_deduction = ?,
         gross_salary = ?, total_deductions = ?, net_salary = ?,
         status = ?, payment_date = ?, payment_method = ?, notes = ?,
         updated_at = datetime('now')
     WHERE id = ?`
  ).run(
    fields.basicSalary,
    fields.hra,
    fields.allowances,
    fields.bonus,
    fields.taxDeduction,
    fields.pfDeduction,
    fields.otherDeductions,
    fields.unpaidLeaveDeduction,
    gross,
    deductions,
    net,
    payload.status || current.status,
    payload.paymentDate !== undefined ? payload.paymentDate || null : current.paymentDate || null,
    payload.paymentMethod || current.paymentMethod,
    payload.notes !== undefined ? payload.notes.trim() : current.notes,
    Number(id)
  );

  return getPayrollById(id);
}

function listPayroll({ employeeId, payPeriod, status } = {}) {
  const db = getDb();
  const conditions = [];
  const params = [];

  if (employeeId) {
    conditions.push('p.employee_id = ?');
    params.push(Number(employeeId));
  }
  if (payPeriod) {
    conditions.push('p.pay_period = ?');
    params.push(payPeriod);
  }
  if (status) {
    conditions.push('p.status = ?');
    params.push(status);
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const rows = db
    .prepare(
      `SELECT p.*, e.employee_code, e.first_name, e.last_name, e.designation, d.name AS department_name
       FROM payroll p
       INNER JOIN employees e ON e.id = p.employee_id
       LEFT JOIN departments d ON d.id = e.department_id
       ${where}
       ORDER BY p.pay_period DESC, e.first_name ASC`
    )
    .all(...params);

  return rows.map(mapPayroll);
}

function generateMonthlyPayrollForAll(payPeriod, generatedByUserId) {
  const db = getDb();
  const employees = db.prepare("SELECT id FROM employees WHERE status = 'active'").all();
  const created = [];
  const skipped = [];

  for (const emp of employees) {
    try {
      const rec = createPayroll({ employeeId: emp.id, payPeriod, status: 'processed' }, generatedByUserId);
      created.push(rec);
    } catch (err) {
      if (err.code === 'CONFLICT') {
        skipped.push(emp.id);
      } else {
        throw err;
      }
    }
  }
  return { payPeriod, createdCount: created.length, skippedCount: skipped.length, created };
}

module.exports = {
  getPayrollById,
  createPayroll,
  updatePayroll,
  listPayroll,
  generateMonthlyPayrollForAll,
};
