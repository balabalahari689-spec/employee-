(function () {
  let currentUser = null;
  let cachedEmployees = [];
  let cachedDepartments = [];
  let cachedManagers = [];
  let cachedGoals = [];
  let currentPerfTab = 'goals';

  const titles = {
    overview: 'Admin Dashboard',
    employees: 'Employee Management',
    departments: 'Departments',
    attendance: 'Attendance Management',
    leaves: 'Leave Requests',
    payroll: 'Payroll Management',
    performance: 'Performance Tracking',
    reports: 'Reports & CSV Export',
    logs: 'Activity Audit Logs',
  };

  function switchSection(section) {
    document.querySelectorAll('.nav-item').forEach((btn) => btn.classList.toggle('active', btn.dataset.section === section));
    document.querySelectorAll('.section-view').forEach((el) => el.classList.toggle('active', el.id === `section-${section}`));
    document.getElementById('page-title').textContent = titles[section] || 'Admin Dashboard';

    if (section === 'overview') loadOverview();
    if (section === 'employees') loadEmployees();
    if (section === 'departments') loadDepartments();
    if (section === 'attendance') loadAttendance();
    if (section === 'leaves') loadLeaves();
    if (section === 'payroll') loadPayroll();
    if (section === 'performance') loadPerformance(currentPerfTab);
    if (section === 'logs') loadLogs();
  }

  function kpiCard(label, value, sub, tone = 'blue', icon = '') {
    return `
      <div class="kpi-card">
        <div>
          <div class="kpi-label">${UI.esc(label)}</div>
          <div class="kpi-value">${UI.esc(value)}</div>
          ${sub ? `<div class="kpi-sub">${UI.esc(sub)}</div>` : ''}
        </div>
        <div class="kpi-icon ${tone}">${icon}</div>
      </div>
    `;
  }

  async function ensureMetaLoaded() {
    const [deptRes, empRes, mgrRes] = await Promise.all([
      API.get('/api/departments'),
      API.get('/api/employees'),
      API.get('/api/employees/managers'),
    ]);
    cachedDepartments = deptRes.data || [];
    cachedEmployees = empRes.data || [];
    cachedManagers = mgrRes.data || [];

    const deptFilter = document.getElementById('emp-dept-filter');
    if (deptFilter) {
      const current = deptFilter.value;
      deptFilter.innerHTML =
        '<option value="">All Departments</option>' +
        cachedDepartments.map((d) => `<option value="${d.id}">${UI.esc(d.name)}</option>`).join('');
      deptFilter.value = current;
    }
  }

  // ==================== OVERVIEW ====================
  async function loadOverview() {
    try {
      UI.showLoader();
      const res = await API.get('/api/dashboard/admin');
      const d = res.data;
      UI.renderDbBadges(d.mongoStatus);
      UI.showMongoBannerIfNeeded('mongo-banner', d.mongoStatus);

      const k = d.kpis;
      document.getElementById('admin-kpis').innerHTML = [
        kpiCard('Total Employees', k.totalEmployees, 'Registered in SQLite', 'blue', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/></svg>'),
        kpiCard('Active Employees', k.activeEmployees, 'Currently active', 'green', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>'),
        kpiCard('Total Departments', k.totalDepartments, 'Org units', 'purple', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 21h18"/><path d="M5 21V7l8-4v18"/><path d="M19 21V11l-6-4"/></svg>'),
        kpiCard("Today's Attendance", k.todayPresent, `Date: ${d.today}`, 'green', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="3" y1="10" x2="21" y2="10"/></svg>'),
        kpiCard('Absent Today', k.todayAbsent, 'Marked absent', 'red', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>'),
        kpiCard('Pending Leaves', k.pendingLeaves, 'Awaiting review', 'amber', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>'),
        kpiCard('Avg Performance', k.averagePerformanceScore !== null ? k.averagePerformanceScore : '—', d.mongoStatus?.connected ? 'MongoDB weighted score' : 'Connect MongoDB', 'blue', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>'),
      ].join('');

      // 1. Attendance Trend Chart
      const trend = d.charts.attendanceTrend || [];
      UI.renderChart('chart-attendance-trend', {
        type: 'line',
        data: {
          labels: trend.map((r) => r.date.slice(5)),
          datasets: [
            { label: 'Present/Late', data: trend.map((r) => r.present), borderColor: '#2563eb', backgroundColor: 'rgba(37,99,235,0.12)', fill: true, tension: 0.35 },
            { label: 'Absent', data: trend.map((r) => r.absent), borderColor: '#dc2626', backgroundColor: 'rgba(220,38,38,0.08)', fill: true, tension: 0.35 },
          ],
        },
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom' } }, scales: { y: { beginAtZero: true, ticks: { precision: 0 } } } },
      });

      // 2. Department Distribution Chart
      const depts = d.charts.departmentDistribution || [];
      UI.renderChart('chart-dept-dist', {
        type: 'bar',
        data: {
          labels: depts.map((r) => r.name),
          datasets: [{ label: 'Employees', data: depts.map((r) => r.count), backgroundColor: ['#1e3a8a', '#2563eb', '#3b82f6', '#60a5fa', '#93c5fd'], borderRadius: 6 }],
        },
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true, ticks: { precision: 0 } } } },
      });

      // 3. Leave Status Chart
      const ls = d.charts.leaveStatusBreakdown || [];
      UI.renderChart('chart-leave-status', {
        type: 'doughnut',
        data: {
          labels: ls.map((r) => r.status),
          datasets: [{ data: ls.map((r) => r.count), backgroundColor: ['#f59e0b', '#16a34a', '#dc2626', '#64748b'] }],
        },
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom' } } },
      });

      // 4. Performance Ratings Chart
      const rd = d.charts.ratingDistribution || [];
      UI.renderChart('chart-perf-dist', {
        type: 'doughnut',
        data: {
          labels: rd.length ? rd.map((r) => r.rating) : ['No Reviews Yet'],
          datasets: [{ data: rd.length ? rd.map((r) => r.count) : [1], backgroundColor: rd.length ? ['#16a34a', '#2563eb', '#f59e0b', '#ea580c', '#dc2626'] : ['#e2e8f0'] }],
        },
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom' } } },
      });

      // Top Performers table
      const top = d.topPerformers || [];
      document.getElementById('top-performers-table').innerHTML = top.length
        ? `<div class="table-wrap"><table class="data-table"><thead><tr><th>Employee</th><th>Department</th><th>Period</th><th>Score</th><th>Rating</th></tr></thead><tbody>
            ${top.map((r) => `<tr><td><strong>${UI.esc(r.employeeName)}</strong></td><td>${UI.esc(r.departmentName)}</td><td>${UI.esc(r.period)}</td><td><strong style="color:#1d4ed8;">${r.finalScore}</strong></td><td>${UI.statusBadge(r.rating)}</td></tr>`).join('')}
          </tbody></table></div>`
        : `<div class="empty-state"><strong>No performance reviews yet</strong>${d.mongoStatus?.connected ? 'Use the Performance tab to run automated reviews.' : 'Connect MongoDB Atlas to view performance rankings.'}</div>`;
    } catch (err) {
      UI.toast(err.message, 'error');
    } finally {
      UI.hideLoader();
    }
  }

  // ==================== EMPLOYEES ====================
  async function loadEmployees() {
    try {
      UI.showLoader();
      const search = document.getElementById('emp-search').value.trim();
      const departmentId = document.getElementById('emp-dept-filter').value;
      const status = document.getElementById('emp-status-filter').value;
      const res = await API.get('/api/employees', { search, departmentId, status });
      const rows = res.data || [];
      if (!search && !departmentId && !status) cachedEmployees = rows;

      const wrap = document.getElementById('employees-table-wrap');
      if (!rows.length) {
        wrap.innerHTML = '<div class="empty-state"><strong>No employees match your filter</strong>Try clearing your search criteria.</div>';
        return;
      }

      wrap.innerHTML = `
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Employee</th>
                <th>Code</th>
                <th>Department</th>
                <th>Designation</th>
                <th>Role</th>
                <th>Salary</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              ${rows.map((e) => `
                <tr>
                  <td><strong>${UI.esc(e.fullName)}</strong><div style="font-size:12px;color:#64748b;">${UI.esc(e.email)}</div></td>
                  <td>${UI.esc(e.employeeCode)}</td>
                  <td>${UI.esc(e.departmentName)}</td>
                  <td>${UI.esc(e.designation)}</td>
                  <td>${UI.statusBadge(e.role)}</td>
                  <td>${UI.formatCurrency(e.baseSalary)}</td>
                  <td>${UI.statusBadge(e.status)}</td>
                  <td class="actions-cell">
                    <button class="btn btn-secondary btn-sm" data-edit-emp="${e.id}">Edit</button>
                    ${e.status !== 'inactive' && e.id !== currentUser.employeeId ? `<button class="btn btn-ghost-danger btn-sm" data-deact-emp="${e.id}">Deactivate</button>` : ''}
                  </td>
                </tr>`).join('')}
            </tbody>
          </table>
        </div>`;

      wrap.querySelectorAll('[data-edit-emp]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const emp = rows.find((x) => x.id === Number(btn.dataset.editEmp));
          if (emp) openEmployeeModal(emp);
        });
      });

      wrap.querySelectorAll('[data-deact-emp]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const emp = rows.find((x) => x.id === Number(btn.dataset.deactEmp));
          const ok = await UI.confirmDialog({
            title: 'Deactivate Employee',
            message: `Deactivate ${emp.fullName}? Their login account will also be disabled immediately.`,
            confirmText: 'Deactivate',
            danger: true,
          });
          if (!ok) return;
          try {
            UI.showLoader();
            const r = await API.patch(`/api/employees/${emp.id}/deactivate`);
            UI.toast(r.message, 'success');
            await ensureMetaLoaded();
            loadEmployees();
          } catch (err) {
            UI.toast(err.message, 'error');
          } finally {
            UI.hideLoader();
          }
        });
      });
    } catch (err) {
      UI.toast(err.message, 'error');
    } finally {
      UI.hideLoader();
    }
  }

  function openEmployeeModal(emp = null) {
    const isEdit = Boolean(emp);
    const deptOpts = '<option value="">Unassigned</option>' + cachedDepartments.map((d) => `<option value="${d.id}" ${emp?.departmentId === d.id ? 'selected' : ''}>${UI.esc(d.name)}</option>`).join('');
    const mgrOpts = '<option value="">None</option>' + cachedManagers.filter((m) => !emp || m.id !== emp.id).map((m) => `<option value="${m.id}" ${emp?.managerId === m.id ? 'selected' : ''}>${UI.esc(m.fullName)} (${UI.esc(m.designation)})</option>`).join('');

    const modal = UI.openModal({
      title: isEdit ? `Edit Employee: ${emp.fullName}` : 'Add New Employee',
      size: 'lg',
      bodyHtml: `
        <form id="employee-form">
          <div class="form-grid">
            <div class="form-group"><label>First Name</label><input name="firstName" class="form-control" required value="${UI.esc(emp?.firstName || '')}" /></div>
            <div class="form-group"><label>Last Name</label><input name="lastName" class="form-control" required value="${UI.esc(emp?.lastName || '')}" /></div>
            <div class="form-group"><label>Email Address</label><input type="email" name="email" class="form-control" required value="${UI.esc(emp?.email || '')}" /></div>
            ${!isEdit ? `<div class="form-group"><label>Initial Password</label><input type="password" name="password" class="form-control" minlength="8" required placeholder="Min 8 characters" /></div>` : `<div class="form-group"><label>Phone</label><input name="phone" class="form-control" value="${UI.esc(emp?.phone || '')}" /></div>`}
            ${!isEdit ? `<div class="form-group"><label>Phone</label><input name="phone" class="form-control" placeholder="10-digit number" /></div>` : ''}
            <div class="form-group"><label>Designation</label><input name="designation" class="form-control" required value="${UI.esc(emp?.designation || '')}" placeholder="e.g., Backend Engineer" /></div>
            <div class="form-group"><label>Role</label>
              <select name="role" class="form-control">
                <option value="employee" ${emp?.role === 'employee' ? 'selected' : ''}>Employee</option>
                <option value="manager" ${emp?.role === 'manager' ? 'selected' : ''}>Manager</option>
                <option value="admin" ${emp?.role === 'admin' ? 'selected' : ''}>Admin / HR</option>
              </select>
            </div>
            <div class="form-group"><label>Department</label><select name="departmentId" class="form-control">${deptOpts}</select></div>
            <div class="form-group"><label>Reporting Manager</label><select name="managerId" class="form-control">${mgrOpts}</select></div>
            <div class="form-group"><label>Employment Type</label>
              <select name="employmentType" class="form-control">
                ${['full_time', 'part_time', 'contract', 'intern'].map((t) => `<option value="${t}" ${emp?.employmentType === t ? 'selected' : ''}>${t.replace('_', ' ')}</option>`).join('')}
              </select>
            </div>
            <div class="form-group"><label>Join Date</label><input type="date" name="joinDate" class="form-control" required value="${UI.esc(emp?.joinDate || UI.today())}" /></div>
            <div class="form-group"><label>Monthly Base Salary (₹)</label><input type="number" step="0.01" min="0" name="baseSalary" class="form-control" required value="${emp?.baseSalary ?? 50000}" /></div>
            ${isEdit ? `<div class="form-group"><label>Status</label>
              <select name="status" class="form-control">
                ${['active', 'inactive', 'on_leave', 'terminated'].map((s) => `<option value="${s}" ${emp?.status === s ? 'selected' : ''}>${s.replace('_', ' ')}</option>`).join('')}
              </select>
            </div>` : ''}
          </div>
          <div class="form-group"><label>Address</label><input name="address" class="form-control" value="${UI.esc(emp?.address || '')}" /></div>
        </form>
      `,
      footerHtml: `
        <button type="button" class="btn btn-secondary" data-close-modal>Cancel</button>
        <button type="submit" form="employee-form" class="btn btn-primary">${isEdit ? 'Save Changes' : 'Create Employee'}</button>
      `,
    });

    modal.querySelector('#employee-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = Object.fromEntries(new FormData(e.target).entries());
      fd.baseSalary = Number(fd.baseSalary);
      fd.departmentId = fd.departmentId ? Number(fd.departmentId) : null;
      fd.managerId = fd.managerId ? Number(fd.managerId) : null;
      try {
        UI.showLoader();
        const res = isEdit ? await API.put(`/api/employees/${emp.id}`, fd) : await API.post('/api/employees', fd);
        UI.toast(res.message, 'success');
        UI.closeModal();
        await ensureMetaLoaded();
        loadEmployees();
      } catch (err) {
        UI.toast(err.message, 'error');
      } finally {
        UI.hideLoader();
      }
    });
  }

  // ==================== DEPARTMENTS ====================
  async function loadDepartments() {
    try {
      UI.showLoader();
      const res = await API.get('/api/departments');
      cachedDepartments = res.data || [];
      const wrap = document.getElementById('departments-table-wrap');
      if (!cachedDepartments.length) {
        wrap.innerHTML = '<div class="empty-state"><strong>No departments yet</strong>Create your first department.</div>';
        return;
      }
      wrap.innerHTML = `
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>Department</th><th>Code</th><th>Head</th><th>Employees</th><th>Budget</th><th>Actions</th></tr></thead>
            <tbody>
              ${cachedDepartments.map((d) => `
                <tr>
                  <td><strong>${UI.esc(d.name)}</strong><div style="font-size:12px;color:#64748b;">${UI.esc(d.description)}</div></td>
                  <td><span class="badge badge-blue">${UI.esc(d.code)}</span></td>
                  <td>${UI.esc(d.headName || '—')}</td>
                  <td>${d.activeEmployeeCount} active / ${d.employeeCount} total</td>
                  <td>${UI.formatCurrency(d.budget)}</td>
                  <td class="actions-cell">
                    <button class="btn btn-secondary btn-sm" data-edit-dept="${d.id}">Edit</button>
                    <button class="btn btn-ghost-danger btn-sm" data-del-dept="${d.id}">Delete</button>
                  </td>
                </tr>`).join('')}
            </tbody>
          </table>
        </div>`;

      wrap.querySelectorAll('[data-edit-dept]').forEach((btn) => {
        btn.addEventListener('click', () => openDeptModal(cachedDepartments.find((x) => x.id === Number(btn.dataset.editDept))));
      });
      wrap.querySelectorAll('[data-del-dept]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const dept = cachedDepartments.find((x) => x.id === Number(btn.dataset.delDept));
          const ok = await UI.confirmDialog({ title: 'Delete Department', message: `Delete "${dept.name}"? Assigned employees will become unassigned.`, confirmText: 'Delete', danger: true });
          if (!ok) return;
          try {
            await API.del(`/api/departments/${dept.id}`);
            UI.toast('Department deleted.', 'success');
            await ensureMetaLoaded();
            loadDepartments();
          } catch (err) {
            UI.toast(err.message, 'error');
          }
        });
      });
    } catch (err) {
      UI.toast(err.message, 'error');
    } finally {
      UI.hideLoader();
    }
  }

  function openDeptModal(dept = null) {
    const isEdit = Boolean(dept);
    const headOpts = '<option value="">None</option>' + cachedEmployees.map((e) => `<option value="${e.id}" ${dept?.headEmployeeId === e.id ? 'selected' : ''}>${UI.esc(e.fullName)}</option>`).join('');
    const modal = UI.openModal({
      title: isEdit ? 'Edit Department' : 'Create Department',
      bodyHtml: `
        <form id="dept-form">
          <div class="form-grid">
            <div class="form-group"><label>Name</label><input name="name" class="form-control" required value="${UI.esc(dept?.name || '')}" /></div>
            <div class="form-group"><label>Code</label><input name="code" class="form-control" required value="${UI.esc(dept?.code || '')}" placeholder="e.g., ENG" /></div>
          </div>
          <div class="form-group"><label>Description</label><textarea name="description" class="form-control">${UI.esc(dept?.description || '')}</textarea></div>
          <div class="form-grid">
            <div class="form-group"><label>Annual Budget (₹)</label><input type="number" step="0.01" min="0" name="budget" class="form-control" value="${dept?.budget ?? 0}" /></div>
            <div class="form-group"><label>Department Head</label><select name="headEmployeeId" class="form-control">${headOpts}</select></div>
          </div>
        </form>
      `,
      footerHtml: `<button type="button" class="btn btn-secondary" data-close-modal>Cancel</button><button type="submit" form="dept-form" class="btn btn-primary">${isEdit ? 'Save' : 'Create'}</button>`,
    });

    modal.querySelector('#dept-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = Object.fromEntries(new FormData(e.target).entries());
      fd.budget = Number(fd.budget || 0);
      fd.headEmployeeId = fd.headEmployeeId ? Number(fd.headEmployeeId) : null;
      try {
        UI.showLoader();
        const res = isEdit ? await API.put(`/api/departments/${dept.id}`, fd) : await API.post('/api/departments', fd);
        UI.toast(res.message, 'success');
        UI.closeModal();
        await ensureMetaLoaded();
        loadDepartments();
      } catch (err) {
        UI.toast(err.message, 'error');
      } finally {
        UI.hideLoader();
      }
    });
  }

  // ==================== ATTENDANCE ====================
  async function loadAttendance() {
    try {
      UI.showLoader();
      const month = document.getElementById('att-month-filter').value;
      const date = document.getElementById('att-date-filter').value;
      const res = await API.get('/api/attendance', date ? { date } : { month });
      const rows = res.data || [];
      const wrap = document.getElementById('attendance-table-wrap');
      if (!rows.length) {
        wrap.innerHTML = '<div class="empty-state"><strong>No attendance records found</strong>Try choosing another month or mark attendance.</div>';
        return;
      }
      wrap.innerHTML = `
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>Employee</th><th>Department</th><th>Date</th><th>Status</th><th>Check In</th><th>Check Out</th><th>Hours</th><th>Notes</th></tr></thead>
            <tbody>
              ${rows.map((r) => `
                <tr>
                  <td><strong>${UI.esc(r.employeeName)}</strong><div style="font-size:11.5px;color:#64748b;">${UI.esc(r.employeeCode)}</div></td>
                  <td>${UI.esc(r.departmentName)}</td>
                  <td>${UI.formatDate(r.date)}</td>
                  <td>${UI.statusBadge(r.status)}</td>
                  <td>${UI.esc(r.checkIn || '—')}</td>
                  <td>${UI.esc(r.checkOut || '—')}</td>
                  <td>${r.workHours ? r.workHours + ' h' : '—'}</td>
                  <td>${UI.esc(r.notes || '')}</td>
                </tr>`).join('')}
            </tbody>
          </table>
        </div>`;
    } catch (err) {
      UI.toast(err.message, 'error');
    } finally {
      UI.hideLoader();
    }
  }

  function openMarkAttendanceModal() {
    const empOpts = cachedEmployees.filter((e) => e.status === 'active').map((e) => `<option value="${e.id}">${UI.esc(e.fullName)} (${UI.esc(e.employeeCode)})</option>`).join('');
    const modal = UI.openModal({
      title: 'Mark Employee Attendance',
      bodyHtml: `
        <form id="att-form">
          <div class="form-grid">
            <div class="form-group"><label>Employee</label><select name="employeeId" class="form-control" required>${empOpts}</select></div>
            <div class="form-group"><label>Date</label><input type="date" name="date" class="form-control" required value="${UI.today()}" /></div>
            <div class="form-group"><label>Status</label>
              <select name="status" class="form-control">
                <option value="present">Present</option>
                <option value="late">Late</option>
                <option value="half_day">Half Day</option>
                <option value="absent">Absent</option>
                <option value="on_leave">On Leave</option>
              </select>
            </div>
            <div class="form-group"><label>Notes</label><input name="notes" class="form-control" placeholder="Optional notes" /></div>
            <div class="form-group"><label>Check-In (HH:MM)</label><input type="time" name="checkIn" class="form-control" value="09:00" /></div>
            <div class="form-group"><label>Check-Out (HH:MM)</label><input type="time" name="checkOut" class="form-control" value="18:00" /></div>
          </div>
        </form>
      `,
      footerHtml: `<button type="button" class="btn btn-secondary" data-close-modal>Cancel</button><button type="submit" form="att-form" class="btn btn-primary">Save Attendance</button>`,
    });

    modal.querySelector('#att-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = Object.fromEntries(new FormData(e.target).entries());
      fd.employeeId = Number(fd.employeeId);
      try {
        UI.showLoader();
        const res = await API.post('/api/attendance', fd);
        UI.toast(res.message, 'success');
        UI.closeModal();
        loadAttendance();
      } catch (err) {
        UI.toast(err.message, 'error');
      } finally {
        UI.hideLoader();
      }
    });
  }

  async function openMonthlySummaryModal() {
    const month = document.getElementById('att-month-filter').value || UI.currentMonth();
    try {
      UI.showLoader();
      const res = await API.get('/api/attendance/report/monthly', { month });
      const rows = res.data.summary || [];
      UI.openModal({
        title: `Monthly Attendance Summary (${month})`,
        size: 'lg',
        bodyHtml: `<div class="table-wrap"><table class="data-table"><thead><tr><th>Employee</th><th>Present</th><th>Late</th><th>Half</th><th>Absent</th><th>Hours</th><th>Rate</th></tr></thead><tbody>
          ${rows.map((r) => `<tr><td><strong>${UI.esc(r.employeeName)}</strong></td><td>${r.presentDays}</td><td>${r.lateDays}</td><td>${r.halfDays}</td><td>${r.absentDays}</td><td>${r.totalHours} h</td><td><strong>${r.attendanceRate}%</strong></td></tr>`).join('')}
        </tbody></table></div>`,
        footerHtml: `<a class="btn btn-primary btn-sm" href="/api/reports/attendance?month=${encodeURIComponent(month)}&format=csv">Download CSV</a><button class="btn btn-secondary btn-sm" data-close-modal>Close</button>`,
      });
    } catch (err) {
      UI.toast(err.message, 'error');
    } finally {
      UI.hideLoader();
    }
  }

  // ==================== LEAVES ====================
  async function loadLeaves() {
    try {
      UI.showLoader();
      const status = document.getElementById('leave-status-filter').value;
      const res = await API.get('/api/leaves', { status });
      const rows = res.data || [];
      const wrap = document.getElementById('leaves-table-wrap');
      if (!rows.length) {
        wrap.innerHTML = '<div class="empty-state"><strong>No leave requests found</strong></div>';
        return;
      }
      wrap.innerHTML = `
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>Employee</th><th>Type</th><th>Dates</th><th>Days</th><th>Reason</th><th>Status</th><th>Actions</th></tr></thead>
            <tbody>
              ${rows.map((l) => `
                <tr>
                  <td><strong>${UI.esc(l.employeeName)}</strong><div style="font-size:11.5px;color:#64748b;">${UI.esc(l.departmentName)}</div></td>
                  <td>${UI.statusBadge(l.leaveType)}</td>
                  <td>${UI.formatDate(l.startDate)} – ${UI.formatDate(l.endDate)}</td>
                  <td>${l.days}</td>
                  <td style="max-width:220px;">${UI.esc(l.reason)}</td>
                  <td>${UI.statusBadge(l.status)}</td>
                  <td class="actions-cell">
                    ${l.status === 'pending' ? `
                      <button class="btn btn-success btn-sm" data-review-leave="${l.id}" data-decision="approved">Approve</button>
                      <button class="btn btn-ghost-danger btn-sm" data-review-leave="${l.id}" data-decision="rejected">Reject</button>
                    ` : `<span style="font-size:12px;color:#64748b;">${UI.esc(l.reviewRemarks || 'Reviewed')}</span>`}
                  </td>
                </tr>`).join('')}
            </tbody>
          </table>
        </div>`;

      wrap.querySelectorAll('[data-review-leave]').forEach((btn) => {
        btn.addEventListener('click', () => openLeaveReviewModal(btn.dataset.reviewLeave, btn.dataset.decision));
      });
    } catch (err) {
      UI.toast(err.message, 'error');
    } finally {
      UI.hideLoader();
    }
  }

  function openLeaveReviewModal(leaveId, decision) {
    const modal = UI.openModal({
      title: `${decision === 'approved' ? 'Approve' : 'Reject'} Leave Request`,
      size: 'sm',
      bodyHtml: `<form id="lv-rv-form"><div class="form-group"><label>Remarks (Optional)</label><textarea name="reviewRemarks" class="form-control" placeholder="Add a short note for the employee..."></textarea></div></form>`,
      footerHtml: `<button class="btn btn-secondary" data-close-modal>Cancel</button><button type="submit" form="lv-rv-form" class="btn ${decision === 'approved' ? 'btn-success' : 'btn-danger'}">${decision === 'approved' ? 'Approve Leave' : 'Reject Leave'}</button>`,
    });
    modal.querySelector('#lv-rv-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const reviewRemarks = new FormData(e.target).get('reviewRemarks');
      try {
        UI.showLoader();
        const res = await API.patch(`/api/leaves/${leaveId}/review`, { status: decision, reviewRemarks });
        UI.toast(res.message, 'success');
        UI.closeModal();
        loadLeaves();
      } catch (err) {
        UI.toast(err.message, 'error');
      } finally {
        UI.hideLoader();
      }
    });
  }

  // ==================== PAYROLL ====================
  async function loadPayroll() {
    try {
      UI.showLoader();
      const payPeriod = document.getElementById('pay-period-filter').value;
      const res = await API.get('/api/payroll', { payPeriod });
      const rows = res.data || [];
      const wrap = document.getElementById('payroll-table-wrap');
      if (!rows.length) {
        wrap.innerHTML = '<div class="empty-state"><strong>No payroll records for this period</strong>Use "Generate All for Month" or add a record.</div>';
        return;
      }
      wrap.innerHTML = `
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>Employee</th><th>Period</th><th>Basic</th><th>Gross</th><th>Deductions</th><th>Net Salary</th><th>Status</th><th>Action</th></tr></thead>
            <tbody>
              ${rows.map((p) => `
                <tr>
                  <td><strong>${UI.esc(p.employeeName)}</strong><div style="font-size:11.5px;color:#64748b;">${UI.esc(p.departmentName)}</div></td>
                  <td>${UI.esc(p.payPeriod)}</td>
                  <td>${UI.formatCurrency(p.basicSalary)}</td>
                  <td>${UI.formatCurrency(p.grossSalary)}</td>
                  <td>${UI.formatCurrency(p.totalDeductions)}</td>
                  <td><strong>${UI.formatCurrency(p.netSalary)}</strong></td>
                  <td>${UI.statusBadge(p.status)}</td>
                  <td>${p.status !== 'paid' ? `<button class="btn btn-success btn-sm" data-mark-paid="${p.id}">Mark Paid</button>` : `<span style="font-size:12px;color:#16a34a;">${UI.formatDate(p.paymentDate)}</span>`}</td>
                </tr>`).join('')}
            </tbody>
          </table>
        </div>`;
      wrap.querySelectorAll('[data-mark-paid]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          try {
            await API.put(`/api/payroll/${btn.dataset.markPaid}`, { status: 'paid', paymentDate: UI.today() });
            UI.toast('Marked as paid.', 'success');
            loadPayroll();
          } catch (err) {
            UI.toast(err.message, 'error');
          }
        });
      });
    } catch (err) {
      UI.toast(err.message, 'error');
    } finally {
      UI.hideLoader();
    }
  }

  function openAddPayrollModal() {
    const empOpts = cachedEmployees.filter((e) => e.status === 'active').map((e) => `<option value="${e.id}">${UI.esc(e.fullName)} (${UI.formatCurrency(e.baseSalary)})</option>`).join('');
    const modal = UI.openModal({
      title: 'Create Payroll Record',
      bodyHtml: `
        <form id="payroll-form">
          <div class="form-grid">
            <div class="form-group"><label>Employee</label><select name="employeeId" class="form-control" required>${empOpts}</select></div>
            <div class="form-group"><label>Pay Period</label><input type="month" name="payPeriod" class="form-control" required value="${document.getElementById('pay-period-filter').value || UI.currentMonth()}" /></div>
            <div class="form-group"><label>Bonus (₹)</label><input type="number" step="0.01" min="0" name="bonus" class="form-control" value="0" /></div>
            <div class="form-group"><label>Other Deductions (₹)</label><input type="number" step="0.01" min="0" name="otherDeductions" class="form-control" value="0" /></div>
            <div class="form-group"><label>Status</label><select name="status" class="form-control"><option value="processed">Processed</option><option value="paid">Paid</option><option value="draft">Draft</option></select></div>
            <div class="form-group"><label>Payment Date</label><input type="date" name="paymentDate" class="form-control" value="${UI.today()}" /></div>
          </div>
          <p style="font-size:12px;color:#64748b;margin:0;">Basic (60%), HRA (25%), Allowances (15%), PF (12% of basic), Tax (8%), and approved unpaid leave deductions are auto-calculated.</p>
        </form>
      `,
      footerHtml: `<button class="btn btn-secondary" data-close-modal>Cancel</button><button type="submit" form="payroll-form" class="btn btn-primary">Create Payroll</button>`,
    });
    modal.querySelector('#payroll-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = Object.fromEntries(new FormData(e.target).entries());
      fd.employeeId = Number(fd.employeeId);
      fd.bonus = Number(fd.bonus || 0);
      fd.otherDeductions = Number(fd.otherDeductions || 0);
      try {
        UI.showLoader();
        const res = await API.post('/api/payroll', fd);
        UI.toast(res.message, 'success');
        UI.closeModal();
        loadPayroll();
      } catch (err) {
        UI.toast(err.message, 'error');
      } finally {
        UI.hideLoader();
      }
    });
  }

  // ==================== PERFORMANCE ====================
  async function loadPerformance(tab = currentPerfTab) {
    currentPerfTab = tab;
    document.querySelectorAll('#perf-subtabs .subtab').forEach((b) => b.classList.toggle('active', b.dataset.subtab === tab));
    document.querySelectorAll('#section-performance .subtab-panel').forEach((p) => p.classList.toggle('active', p.id === `subtab-${tab}`));

    const target = document.getElementById(`subtab-${tab}`);
    try {
      UI.showLoader();
      if (tab === 'goals') {
        const res = await API.get('/api/performance/goals');
        cachedGoals = res.data || [];
        target.innerHTML = PerfUI.renderGoalsTable(cachedGoals, { canManage: true, onDelete: true });
        target.querySelectorAll('[data-edit-goal]').forEach((btn) => {
          btn.addEventListener('click', () => PerfUI.openGoalModal({ employees: cachedEmployees, goal: cachedGoals.find((g) => g._id === btn.dataset.editGoal), onSaved: () => loadPerformance('goals') }));
        });
        target.querySelectorAll('[data-del-goal]').forEach((btn) => {
          btn.addEventListener('click', async () => {
            const ok = await UI.confirmDialog({ title: 'Delete Goal', message: 'Delete this goal from MongoDB?', confirmText: 'Delete', danger: true });
            if (!ok) return;
            await API.del(`/api/performance/goals/${btn.dataset.delGoal}`);
            UI.toast('Goal deleted.', 'success');
            loadPerformance('goals');
          });
        });
      } else if (tab === 'kpis') {
        const res = await API.get('/api/performance/kpis');
        target.innerHTML = PerfUI.renderKpisTable(res.data || []);
      } else if (tab === 'feedback') {
        const res = await API.get('/api/performance/feedback');
        target.innerHTML = PerfUI.renderFeedbackTable(res.data || []);
      } else if (tab === 'reviews') {
        const res = await API.get('/api/performance/reviews');
        target.innerHTML = PerfUI.renderReviewsTable(res.data || []);
      }
    } catch (err) {
      target.innerHTML = `<div class="card-body"><div class="alert alert-warning">${UI.esc(err.message)}</div></div>`;
    } finally {
      UI.hideLoader();
    }
  }

  // ==================== ACTIVITY LOGS ====================
  async function loadLogs() {
    const wrap = document.getElementById('logs-table-wrap');
    try {
      UI.showLoader();
      const res = await API.get('/api/performance/activity-logs', { limit: 80 });
      const rows = res.data || [];
      if (!rows.length) {
        wrap.innerHTML = '<div class="empty-state"><strong>No activity logs recorded yet</strong></div>';
        return;
      }
      wrap.innerHTML = `
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>Timestamp</th><th>User</th><th>Role</th><th>Action</th><th>Entity</th><th>Status</th><th>IP</th></tr></thead>
            <tbody>
              ${rows.map((l) => `
                <tr>
                  <td style="white-space:nowrap;">${UI.esc(new Date(l.createdAt).toLocaleString('en-IN'))}</td>
                  <td>${UI.esc(l.userEmail)}</td>
                  <td>${UI.statusBadge(l.role)}</td>
                  <td><code>${UI.esc(l.action)}</code></td>
                  <td>${UI.esc(l.entityType)}${l.entityId ? ' #' + UI.esc(l.entityId) : ''}</td>
                  <td>${UI.statusBadge(l.status === 'success' ? 'active' : 'rejected')}</td>
                  <td>${UI.esc(l.ipAddress || '—')}</td>
                </tr>`).join('')}
            </tbody>
          </table>
        </div>`;
    } catch (err) {
      wrap.innerHTML = `<div class="card-body"><div class="alert alert-warning">${UI.esc(err.message)}</div></div>`;
    } finally {
      UI.hideLoader();
    }
  }

  // ==================== INIT ====================
  async function init() {
    UI.initSidebarMobile();
    currentUser = await UI.requireSession(['admin']);
    if (!currentUser) return;

    document.getElementById('att-month-filter').value = UI.currentMonth();
    document.getElementById('pay-period-filter').value = UI.currentMonth();
    document.getElementById('rep-att-month').value = UI.currentMonth();
    document.getElementById('rep-pay-month').value = UI.currentMonth();

    document.querySelectorAll('.nav-item').forEach((btn) => btn.addEventListener('click', () => switchSection(btn.dataset.section)));
    document.getElementById('logout-btn').addEventListener('click', UI.logout);
    document.getElementById('change-pw-btn').addEventListener('click', UI.openChangePasswordModal);

    // Employee controls
    let searchTimer = null;
    document.getElementById('emp-search').addEventListener('input', () => {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(loadEmployees, 250);
    });
    document.getElementById('emp-dept-filter').addEventListener('change', loadEmployees);
    document.getElementById('emp-status-filter').addEventListener('change', loadEmployees);
    document.getElementById('add-employee-btn').addEventListener('click', async () => {
      await ensureMetaLoaded();
      openEmployeeModal();
    });

    // Dept controls
    document.getElementById('add-dept-btn').addEventListener('click', () => openDeptModal());

    // Attendance controls
    document.getElementById('att-month-filter').addEventListener('change', () => {
      document.getElementById('att-date-filter').value = '';
      loadAttendance();
    });
    document.getElementById('att-date-filter').addEventListener('change', loadAttendance);
    document.getElementById('mark-att-btn').addEventListener('click', async () => {
      await ensureMetaLoaded();
      openMarkAttendanceModal();
    });
    document.getElementById('att-monthly-report-btn').addEventListener('click', openMonthlySummaryModal);

    // Leave controls
    document.getElementById('leave-status-filter').addEventListener('change', loadLeaves);

    // Payroll controls
    document.getElementById('pay-period-filter').addEventListener('change', loadPayroll);
    document.getElementById('add-payroll-btn').addEventListener('click', async () => {
      await ensureMetaLoaded();
      openAddPayrollModal();
    });
    document.getElementById('bulk-payroll-btn').addEventListener('click', async () => {
      const payPeriod = document.getElementById('pay-period-filter').value || UI.currentMonth();
      const ok = await UI.confirmDialog({ title: 'Generate Bulk Payroll', message: `Generate payroll records for all active employees for ${payPeriod}? Existing entries will be skipped.`, confirmText: 'Generate Payroll' });
      if (!ok) return;
      try {
        UI.showLoader();
        const res = await API.post('/api/payroll/generate-bulk', { payPeriod });
        UI.toast(res.message, 'success');
        loadPayroll();
      } catch (err) {
        UI.toast(err.message, 'error');
      } finally {
        UI.hideLoader();
      }
    });

    // Performance controls
    document.querySelectorAll('#perf-subtabs .subtab').forEach((b) => b.addEventListener('click', () => loadPerformance(b.dataset.subtab)));
    document.getElementById('perf-add-goal-btn').addEventListener('click', async () => {
      await ensureMetaLoaded();
      PerfUI.openGoalModal({ employees: cachedEmployees.filter((e) => e.id !== currentUser.employeeId), onSaved: () => loadPerformance('goals') });
    });
    document.getElementById('perf-add-kpi-btn').addEventListener('click', async () => {
      await ensureMetaLoaded();
      PerfUI.openKpiModal({ employees: cachedEmployees.filter((e) => e.id !== currentUser.employeeId), onSaved: () => loadPerformance('kpis') });
    });
    document.getElementById('perf-add-fb-btn').addEventListener('click', async () => {
      await ensureMetaLoaded();
      PerfUI.openFeedbackModal({ employees: cachedEmployees.filter((e) => e.id !== currentUser.employeeId), defaultType: 'hr', onSaved: () => loadPerformance('feedback') });
    });
    document.getElementById('perf-calc-review-btn').addEventListener('click', async () => {
      await ensureMetaLoaded();
      PerfUI.openReviewModal({ employees: cachedEmployees.filter((e) => e.id !== currentUser.employeeId), onSaved: () => loadPerformance('reviews') });
    });

    // Report exports
    document.getElementById('rep-att-export').addEventListener('click', () => {
      const m = document.getElementById('rep-att-month').value || UI.currentMonth();
      window.location.href = `/api/reports/attendance?month=${encodeURIComponent(m)}&format=csv`;
    });
    document.getElementById('rep-pay-export').addEventListener('click', () => {
      const m = document.getElementById('rep-pay-month').value || UI.currentMonth();
      window.location.href = `/api/reports/payroll?payPeriod=${encodeURIComponent(m)}&format=csv`;
    });

    document.getElementById('refresh-logs-btn').addEventListener('click', loadLogs);

    await ensureMetaLoaded();
    await loadOverview();
  }

  init();
})();
