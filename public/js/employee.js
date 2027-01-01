(function () {
  let currentUser = null;
  let cachedGoals = [];

  const titles = {
    overview: 'Employee Dashboard',
    profile: 'My Profile',
    attendance: 'My Attendance',
    leaves: 'Leave Management',
    payroll: 'Salary Details',
    goals: 'My Goals & KPIs',
    reviews: 'Performance Reviews',
  };

  function switchSection(section) {
    document.querySelectorAll('.nav-item').forEach((b) => b.classList.toggle('active', b.dataset.section === section));
    document.querySelectorAll('.section-view').forEach((s) => s.classList.toggle('active', s.id === `section-${section}`));
    document.getElementById('page-title').textContent = titles[section] || 'Employee Dashboard';

    if (section === 'overview') loadOverview();
    if (section === 'profile') renderProfile();
    if (section === 'attendance') loadAttendance();
    if (section === 'leaves') loadLeaves();
    if (section === 'payroll') loadPayroll();
    if (section === 'goals') loadGoalsAndKpis();
    if (section === 'reviews') loadReviewsAndFeedback();
  }

  function kpiCard(label, value, sub, tone = 'blue') {
    return `<div class="kpi-card"><div><div class="kpi-label">${UI.esc(label)}</div><div class="kpi-value">${UI.esc(value)}</div><div class="kpi-sub">${UI.esc(sub)}</div></div><div class="kpi-icon ${tone}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg></div></div>`;
  }

  async function doCheckIn() {
    try {
      UI.showLoader();
      const res = await API.post('/api/attendance/check-in');
      UI.toast(res.message, 'success');
      loadOverview();
      loadAttendance();
    } catch (err) {
      UI.toast(err.message, 'error');
    } finally {
      UI.hideLoader();
    }
  }

  async function doCheckOut() {
    try {
      UI.showLoader();
      const res = await API.post('/api/attendance/check-out');
      UI.toast(res.message, 'success');
      loadOverview();
      loadAttendance();
    } catch (err) {
      UI.toast(err.message, 'error');
    } finally {
      UI.hideLoader();
    }
  }

  async function loadOverview() {
    try {
      UI.showLoader();
      const res = await API.get('/api/dashboard/employee');
      const d = res.data;
      currentUser = d.profile;
      UI.renderDbBadges(d.mongoStatus);
      UI.showMongoBannerIfNeeded('mongo-banner', d.mongoStatus);

      document.getElementById('emp-welcome-heading').textContent = `Welcome back, ${d.profile.firstName || d.profile.fullName}!`;
      const attText = d.todayAttendance
        ? `Today (${d.today}): ${d.todayAttendance.status.replace('_', ' ').toUpperCase()} • Check-in ${d.todayAttendance.checkIn || '—'}${d.todayAttendance.checkOut ? ' • Check-out ' + d.todayAttendance.checkOut : ''}`
        : `Today (${d.today}): You haven't checked in yet.`;
      document.getElementById('emp-welcome-sub').textContent = `${d.profile.designation} • ${d.profile.departmentName || 'General'} — ${attText}`;

      const k = d.kpis;
      document.getElementById('emp-kpis').innerHTML = [
        kpiCard('Attendance Rate', k.attendanceRate + '%', `${k.presentDays}/${k.totalDays} working days (${d.month})`, 'green'),
        kpiCard('Leave Balance', k.leaveBalance.total + ' days', `C:${k.leaveBalance.casual} S:${k.leaveBalance.sick} E:${k.leaveBalance.earned}`, 'blue'),
        kpiCard('Pending Leaves', k.pendingLeaves, 'Awaiting approval', 'amber'),
        kpiCard('Assigned Goals', k.assignedGoalsCount, 'Active objectives', 'purple'),
        kpiCard('KPI Progress', k.avgKpiProgress !== null ? k.avgKpiProgress + '%' : '—', 'Average achievement', 'blue'),
        kpiCard('Performance Rating', k.latestScore !== null ? k.latestScore : '—', k.latestRating, 'green'),
      ].join('');

      const rScores = d.latestReview?.scores || { goals: 0, kpis: 0, attendance: k.attendanceRate, feedback: 0, learning: 0 };
      UI.renderChart('chart-emp-perf', {
        type: 'radar',
        data: {
          labels: ['Goals (35%)', 'KPIs (25%)', 'Attendance (15%)', 'Feedback (15%)', 'Learning (10%)'],
          datasets: [{ label: 'Score', data: [rScores.goals, rScores.kpis, rScores.attendance, rScores.feedback, rScores.learning], backgroundColor: 'rgba(37,99,235,0.18)', borderColor: '#2563eb', pointBackgroundColor: '#1d4ed8' }],
        },
        options: { responsive: true, maintainAspectRatio: false, scales: { r: { beginAtZero: true, max: 100 } }, plugins: { legend: { display: false } } },
      });

      UI.renderChart('chart-emp-leave', {
        type: 'bar',
        data: {
          labels: ['Casual', 'Sick', 'Earned'],
          datasets: [{ label: 'Days Remaining', data: [k.leaveBalance.casual, k.leaveBalance.sick, k.leaveBalance.earned], backgroundColor: ['#2563eb', '#16a34a', '#7c3aed'], borderRadius: 6 }],
        },
        options: { responsive: true, maintainAspectRatio: false, scales: { y: { beginAtZero: true, ticks: { precision: 0 } } }, plugins: { legend: { display: false } } },
      });

      document.getElementById('emp-overview-goals').innerHTML = PerfUI.renderGoalsTable(d.goals || [], { canManage: false });
    } catch (err) {
      UI.toast(err.message, 'error');
    } finally {
      UI.hideLoader();
    }
  }

  function renderProfile() {
    const p = currentUser;
    document.getElementById('emp-profile-body').innerHTML = `
      <dl class="profile-dl">
        <div><dt>Full Name</dt><dd>${UI.esc(p.fullName)}</dd></div>
        <div><dt>Employee Code</dt><dd>${UI.esc(p.employeeCode || '—')}</dd></div>
        <div><dt>Email Address</dt><dd>${UI.esc(p.email)}</dd></div>
        <div><dt>Phone</dt><dd>${UI.esc(p.phone || '—')}</dd></div>
        <div><dt>Department</dt><dd>${UI.esc(p.departmentName || '—')}</dd></div>
        <div><dt>Designation</dt><dd>${UI.esc(p.designation || '—')}</dd></div>
        <div><dt>Reporting Manager</dt><dd>${UI.esc(p.managerName || '—')}</dd></div>
        <div><dt>Employment Type</dt><dd>${UI.esc((p.employmentType || '').replace('_', ' ') || '—')}</dd></div>
        <div><dt>Join Date</dt><dd>${UI.formatDate(p.joinDate)}</dd></div>
        <div><dt>Base Monthly Salary</dt><dd>${UI.formatCurrency(p.baseSalary)}</dd></div>
        <div><dt>Status</dt><dd>${UI.statusBadge(p.status)}</dd></div>
        <div><dt>Address</dt><dd>${UI.esc(p.address || '—')}</dd></div>
      </dl>
    `;
  }

  async function loadAttendance() {
    try {
      UI.showLoader();
      const month = document.getElementById('emp-att-month').value || UI.currentMonth();
      const res = await API.get('/api/attendance', { month });
      const rows = res.data || [];
      document.getElementById('emp-att-table').innerHTML = rows.length
        ? `<div class="table-wrap"><table class="data-table"><thead><tr><th>Date</th><th>Status</th><th>Check In</th><th>Check Out</th><th>Hours</th><th>Notes</th></tr></thead><tbody>
          ${rows.map((r) => `<tr><td>${UI.formatDate(r.date)}</td><td>${UI.statusBadge(r.status)}</td><td>${UI.esc(r.checkIn || '—')}</td><td>${UI.esc(r.checkOut || '—')}</td><td>${r.workHours ? r.workHours + ' h' : '—'}</td><td>${UI.esc(r.notes)}</td></tr>`).join('')}
        </tbody></table></div>`
        : '<div class="empty-state"><strong>No attendance records for this month</strong></div>';
    } catch (err) {
      UI.toast(err.message, 'error');
    } finally {
      UI.hideLoader();
    }
  }

  async function loadLeaves() {
    const b = currentUser.leaveBalance || { casual: 0, sick: 0, earned: 0 };
    document.getElementById('emp-leave-cards').innerHTML = [
      kpiCard('Casual Leave', b.casual + ' days', 'Available balance', 'blue'),
      kpiCard('Sick Leave', b.sick + ' days', 'Available balance', 'green'),
      kpiCard('Earned Leave', b.earned + ' days', 'Available balance', 'purple'),
    ].join('');

    try {
      UI.showLoader();
      const res = await API.get('/api/leaves');
      const rows = res.data || [];
      const wrap = document.getElementById('emp-leaves-table');
      wrap.innerHTML = rows.length
        ? `<div class="table-wrap"><table class="data-table"><thead><tr><th>Type</th><th>Start</th><th>End</th><th>Days</th><th>Reason</th><th>Status</th><th>Action</th></tr></thead><tbody>
          ${rows.map((l) => `<tr>
            <td>${UI.statusBadge(l.leaveType)}</td>
            <td>${UI.formatDate(l.startDate)}</td>
            <td>${UI.formatDate(l.endDate)}</td>
            <td>${l.days}</td>
            <td style="max-width:240px;">${UI.esc(l.reason)}</td>
            <td>${UI.statusBadge(l.status)}</td>
            <td>${l.status === 'pending' ? `<button class="btn btn-ghost-danger btn-sm" data-cancel-lv="${l.id}">Cancel</button>` : UI.esc(l.reviewRemarks || '—')}</td>
          </tr>`).join('')}
        </tbody></table></div>`
        : '<div class="empty-state"><strong>No leave applications yet</strong>Click "Apply for Leave" to submit one.</div>';

      wrap.querySelectorAll('[data-cancel-lv]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const ok = await UI.confirmDialog({ title: 'Cancel Leave Request', message: 'Are you sure you want to cancel this pending leave request?', confirmText: 'Cancel Leave', danger: true });
          if (!ok) return;
          try {
            await API.patch(`/api/leaves/${btn.dataset.cancelLv}/cancel`);
            UI.toast('Leave request cancelled.', 'success');
            loadLeaves();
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

  function openApplyLeaveModal() {
    const modal = UI.openModal({
      title: 'Apply for Leave',
      bodyHtml: `<form id="emp-leave-form">
        <div class="form-group"><label>Leave Type</label>
          <select name="leaveType" class="form-control">
            <option value="casual">Casual Leave</option>
            <option value="sick">Sick Leave</option>
            <option value="earned">Earned Leave</option>
            <option value="unpaid">Unpaid Leave</option>
            <option value="maternity">Maternity Leave</option>
            <option value="paternity">Paternity Leave</option>
          </select>
        </div>
        <div class="form-grid">
          <div class="form-group"><label>Start Date</label><input type="date" name="startDate" class="form-control" required value="${UI.today()}" /></div>
          <div class="form-group"><label>End Date</label><input type="date" name="endDate" class="form-control" required value="${UI.today()}" /></div>
        </div>
        <div class="form-group"><label>Reason</label><textarea name="reason" class="form-control" required minlength="5" placeholder="Briefly explain your leave request..."></textarea></div>
      </form>`,
      footerHtml: `<button class="btn btn-secondary" data-close-modal>Cancel</button><button type="submit" form="emp-leave-form" class="btn btn-primary">Submit Leave Request</button>`,
    });
    modal.querySelector('#emp-leave-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        UI.showLoader();
        const res = await API.post('/api/leaves', Object.fromEntries(new FormData(e.target).entries()));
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

  async function loadPayroll() {
    try {
      UI.showLoader();
      const res = await API.get('/api/payroll');
      const rows = res.data || [];
      const wrap = document.getElementById('emp-payroll-table');
      wrap.innerHTML = rows.length
        ? `<div class="table-wrap"><table class="data-table"><thead><tr><th>Pay Period</th><th>Basic</th><th>HRA + Allowances</th><th>Bonus</th><th>Deductions</th><th>Net Salary</th><th>Status</th><th>Slip</th></tr></thead><tbody>
          ${rows.map((p) => `<tr>
            <td><strong>${UI.esc(p.payPeriod)}</strong></td>
            <td>${UI.formatCurrency(p.basicSalary)}</td>
            <td>${UI.formatCurrency(p.hra + p.allowances)}</td>
            <td>${UI.formatCurrency(p.bonus)}</td>
            <td>${UI.formatCurrency(p.totalDeductions)}</td>
            <td><strong>${UI.formatCurrency(p.netSalary)}</strong></td>
            <td>${UI.statusBadge(p.status)}</td>
            <td><button class="btn btn-secondary btn-sm" data-slip="${p.id}">View</button></td>
          </tr>`).join('')}
        </tbody></table></div>`
        : '<div class="empty-state"><strong>No salary records available yet</strong></div>';

      wrap.querySelectorAll('[data-slip]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const p = rows.find((x) => x.id === Number(btn.dataset.slip));
          UI.openModal({
            title: `Payslip — ${p.payPeriod}`,
            bodyHtml: `
              <dl class="profile-dl" style="margin-bottom:16px;">
                <div><dt>Employee</dt><dd>${UI.esc(p.employeeName)} (${UI.esc(p.employeeCode)})</dd></div>
                <div><dt>Department</dt><dd>${UI.esc(p.departmentName)}</dd></div>
                <div><dt>Payment Date</dt><dd>${UI.formatDate(p.paymentDate)}</dd></div>
                <div><dt>Status</dt><dd>${UI.statusBadge(p.status)}</dd></div>
              </dl>
              <table class="data-table">
                <tbody>
                  <tr><td>Basic Salary</td><td style="text-align:right;">${UI.formatCurrency(p.basicSalary)}</td></tr>
                  <tr><td>HRA</td><td style="text-align:right;">${UI.formatCurrency(p.hra)}</td></tr>
                  <tr><td>Allowances</td><td style="text-align:right;">${UI.formatCurrency(p.allowances)}</td></tr>
                  <tr><td>Bonus</td><td style="text-align:right;">${UI.formatCurrency(p.bonus)}</td></tr>
                  <tr><th>Gross Salary</th><th style="text-align:right;">${UI.formatCurrency(p.grossSalary)}</th></tr>
                  <tr><td>Tax Deduction</td><td style="text-align:right;color:#dc2626;">-${UI.formatCurrency(p.taxDeduction)}</td></tr>
                  <tr><td>Provident Fund (PF)</td><td style="text-align:right;color:#dc2626;">-${UI.formatCurrency(p.pfDeduction)}</td></tr>
                  <tr><td>Unpaid Leave Deduction</td><td style="text-align:right;color:#dc2626;">-${UI.formatCurrency(p.unpaidLeaveDeduction)}</td></tr>
                  <tr><th>Net Salary</th><th style="text-align:right;color:#16a34a;font-size:16px;">${UI.formatCurrency(p.netSalary)}</th></tr>
                </tbody>
              </table>`,
            footerHtml: `<button class="btn btn-secondary" data-close-modal>Close</button>`,
          });
        });
      });
    } catch (err) {
      UI.toast(err.message, 'error');
    } finally {
      UI.hideLoader();
    }
  }

  async function loadGoalsAndKpis() {
    const gWrap = document.getElementById('emp-goals-table');
    const kWrap = document.getElementById('emp-kpis-table');
    try {
      UI.showLoader();
      const [gRes, kRes] = await Promise.all([API.get('/api/performance/goals'), API.get('/api/performance/kpis')]);
      cachedGoals = gRes.data || [];
      gWrap.innerHTML = PerfUI.renderGoalsTable(cachedGoals, { canManage: true });
      gWrap.querySelectorAll('[data-edit-goal]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const g = cachedGoals.find((x) => x._id === btn.dataset.editGoal);
          const modal = UI.openModal({
            title: `Update Progress: ${g.title}`,
            size: 'sm',
            bodyHtml: `<form id="emp-goal-prog">
              <div class="form-group"><label>Current Value (Target: ${g.targetValue} ${UI.esc(g.unit)})</label><input type="number" step="any" min="0" name="currentValue" class="form-control" required value="${g.currentValue}" /></div>
              <div class="form-group"><label>Status</label><select name="status" class="form-control">
                ${['not_started', 'in_progress', 'completed'].map((s) => `<option value="${s}" ${g.status === s ? 'selected' : ''}>${s.replace('_', ' ')}</option>`).join('')}
              </select></div>
            </form>`,
            footerHtml: `<button class="btn btn-secondary" data-close-modal>Cancel</button><button type="submit" form="emp-goal-prog" class="btn btn-primary">Update</button>`,
          });
          modal.querySelector('#emp-goal-prog').addEventListener('submit', async (e) => {
            e.preventDefault();
            const fd = Object.fromEntries(new FormData(e.target).entries());
            fd.currentValue = Number(fd.currentValue);
            try {
              const r = await API.put(`/api/performance/goals/${g._id}`, fd);
              UI.toast(r.message, 'success');
              UI.closeModal();
              loadGoalsAndKpis();
            } catch (err) {
              UI.toast(err.message, 'error');
            }
          });
        });
      });
      kWrap.innerHTML = PerfUI.renderKpisTable(kRes.data || []);
    } catch (err) {
      gWrap.innerHTML = `<div class="card-body"><div class="alert alert-warning">${UI.esc(err.message)}</div></div>`;
      kWrap.innerHTML = '';
    } finally {
      UI.hideLoader();
    }
  }

  async function loadReviewsAndFeedback() {
    const rWrap = document.getElementById('emp-reviews-table');
    const fWrap = document.getElementById('emp-feedback-table');
    try {
      UI.showLoader();
      const [rRes, fRes] = await Promise.all([API.get('/api/performance/reviews'), API.get('/api/performance/feedback')]);
      rWrap.innerHTML = PerfUI.renderReviewsTable(rRes.data || []);
      fWrap.innerHTML = PerfUI.renderFeedbackTable(fRes.data || []);
    } catch (err) {
      rWrap.innerHTML = `<div class="card-body"><div class="alert alert-warning">${UI.esc(err.message)}</div></div>`;
      fWrap.innerHTML = '';
    } finally {
      UI.hideLoader();
    }
  }

  async function init() {
    UI.initSidebarMobile();
    currentUser = await UI.requireSession(['employee', 'manager', 'admin']);
    if (!currentUser) return;

    document.getElementById('emp-att-month').value = UI.currentMonth();
    document.querySelectorAll('.nav-item').forEach((b) => b.addEventListener('click', () => switchSection(b.dataset.section)));
    document.getElementById('logout-btn').addEventListener('click', UI.logout);
    document.getElementById('change-pw-btn').addEventListener('click', UI.openChangePasswordModal);
    document.getElementById('profile-pw-btn').addEventListener('click', UI.openChangePasswordModal);
    document.getElementById('btn-checkin').addEventListener('click', doCheckIn);
    document.getElementById('btn-checkout').addEventListener('click', doCheckOut);
    document.getElementById('att-checkin-btn').addEventListener('click', doCheckIn);
    document.getElementById('att-checkout-btn').addEventListener('click', doCheckOut);
    document.getElementById('emp-att-month').addEventListener('change', loadAttendance);
    document.getElementById('apply-leave-btn').addEventListener('click', openApplyLeaveModal);

    await loadOverview();
  }

  init();
})();
