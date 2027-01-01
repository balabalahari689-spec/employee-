(function () {
  let currentUser = null;
  let teamMembers = [];
  let cachedGoals = [];
  let currentPerfTab = 'goals';

  const titles = {
    overview: 'Manager Dashboard',
    team: 'My Team',
    attendance: 'Team Attendance',
    leaves: 'Team Leave Requests',
    performance: 'Goals, KPIs & Reviews',
    reports: 'Team Reports',
    personal: 'My Profile & Salary',
  };

  function switchSection(section) {
    document.querySelectorAll('.nav-item').forEach((b) => b.classList.toggle('active', b.dataset.section === section));
    document.querySelectorAll('.section-view').forEach((s) => s.classList.toggle('active', s.id === `section-${section}`));
    document.getElementById('page-title').textContent = titles[section] || 'Manager Dashboard';

    if (section === 'overview') loadOverview();
    if (section === 'team') loadTeam();
    if (section === 'attendance') loadAttendance();
    if (section === 'leaves') loadLeaves();
    if (section === 'performance') loadPerformance(currentPerfTab);
    if (section === 'personal') loadPersonal();
  }

  async function refreshTeamList() {
    const res = await API.get('/api/employees');
    teamMembers = (res.data || []).filter((e) => e.id !== currentUser.employeeId);
  }

  function kpiCard(label, value, sub, tone = 'blue') {
    return `<div class="kpi-card"><div><div class="kpi-label">${UI.esc(label)}</div><div class="kpi-value">${UI.esc(value)}</div><div class="kpi-sub">${UI.esc(sub)}</div></div><div class="kpi-icon ${tone}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg></div></div>`;
  }

  async function loadOverview() {
    try {
      UI.showLoader();
      const res = await API.get('/api/dashboard/manager');
      const d = res.data;
      UI.renderDbBadges(d.mongoStatus);
      UI.showMongoBannerIfNeeded('mongo-banner', d.mongoStatus);
      const k = d.kpis;
      document.getElementById('manager-kpis').innerHTML = [
        kpiCard('Team Members', k.totalTeamMembers, 'Direct reports', 'blue'),
        kpiCard('Present Today', k.teamPresentToday, `${k.teamAbsentToday} absent`, 'green'),
        kpiCard('Pending Leaves', k.pendingLeaves, 'Awaiting your approval', 'amber'),
        kpiCard('Assigned Goals', k.assignedGoals, `${k.completedGoals} completed`, 'purple'),
        kpiCard('Avg KPI Progress', k.avgKpiProgress !== null ? k.avgKpiProgress + '%' : '—', 'MongoDB KPI logs', 'blue'),
        kpiCard('Avg Team Score', k.avgTeamScore !== null ? k.avgTeamScore : '—', 'Weighted review avg', 'green'),
      ].join('');

      const scores = d.charts.teamScores || [];
      UI.renderChart('chart-team-scores', {
        type: 'bar',
        data: {
          labels: scores.length ? scores.map((s) => s.employeeName) : ['No Reviews'],
          datasets: [{ label: 'Score', data: scores.length ? scores.map((s) => s.finalScore) : [0], backgroundColor: '#2563eb', borderRadius: 6 }],
        },
        options: { responsive: true, maintainAspectRatio: false, scales: { y: { beginAtZero: true, max: 100 } }, plugins: { legend: { display: false } } },
      });

      const gs = d.charts.goalStatusBreakdown || [];
      UI.renderChart('chart-team-goals', {
        type: 'doughnut',
        data: {
          labels: gs.length ? gs.map((g) => g.status.replace('_', ' ')) : ['No Goals'],
          datasets: [{ data: gs.length ? gs.map((g) => g.count) : [1], backgroundColor: gs.length ? ['#16a34a', '#2563eb', '#f59e0b', '#dc2626', '#64748b'] : ['#e2e8f0'] }],
        },
        options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { position: 'bottom' } } },
      });

      const att = d.teamAttendanceSummary || [];
      document.getElementById('mgr-today-att-table').innerHTML = att.length
        ? `<div class="table-wrap"><table class="data-table"><thead><tr><th>Employee</th><th>Designation</th><th>Today Status</th><th>Check In</th><th>Check Out</th></tr></thead><tbody>
          ${att.map((a) => `<tr><td><strong>${UI.esc(a.employeeName)}</strong></td><td>${UI.esc(a.designation)}</td><td>${a.todayStatus ? UI.statusBadge(a.todayStatus) : '<span class="badge badge-slate">Not Marked</span>'}</td><td>${UI.esc(a.checkIn || '—')}</td><td>${UI.esc(a.checkOut || '—')}</td></tr>`).join('')}
        </tbody></table></div>`
        : '<div class="empty-state"><strong>No direct reports assigned yet</strong></div>';
    } catch (err) {
      UI.toast(err.message, 'error');
    } finally {
      UI.hideLoader();
    }
  }

  async function loadTeam() {
    const search = document.getElementById('team-search').value.trim();
    try {
      UI.showLoader();
      const res = await API.get('/api/employees', { search });
      const rows = (res.data || []).filter((e) => e.id !== currentUser.employeeId);
      const wrap = document.getElementById('team-table-wrap');
      wrap.innerHTML = rows.length
        ? `<div class="table-wrap"><table class="data-table"><thead><tr><th>Employee</th><th>Code</th><th>Department</th><th>Designation</th><th>Join Date</th><th>Status</th></tr></thead><tbody>
          ${rows.map((e) => `<tr><td><strong>${UI.esc(e.fullName)}</strong><div style="font-size:12px;color:#64748b;">${UI.esc(e.email)}</div></td><td>${UI.esc(e.employeeCode)}</td><td>${UI.esc(e.departmentName)}</td><td>${UI.esc(e.designation)}</td><td>${UI.formatDate(e.joinDate)}</td><td>${UI.statusBadge(e.status)}</td></tr>`).join('')}
        </tbody></table></div>`
        : '<div class="empty-state"><strong>No team members found</strong></div>';
    } catch (err) {
      UI.toast(err.message, 'error');
    } finally {
      UI.hideLoader();
    }
  }

  async function loadAttendance() {
    try {
      UI.showLoader();
      const month = document.getElementById('mgr-att-month').value || UI.currentMonth();
      const res = await API.get('/api/attendance', { month });
      const rows = res.data || [];
      const wrap = document.getElementById('mgr-att-table-wrap');
      wrap.innerHTML = rows.length
        ? `<div class="table-wrap"><table class="data-table"><thead><tr><th>Employee</th><th>Date</th><th>Status</th><th>Check In</th><th>Check Out</th><th>Hours</th><th>Notes</th></tr></thead><tbody>
          ${rows.map((r) => `<tr><td><strong>${UI.esc(r.employeeName)}</strong></td><td>${UI.formatDate(r.date)}</td><td>${UI.statusBadge(r.status)}</td><td>${UI.esc(r.checkIn || '—')}</td><td>${UI.esc(r.checkOut || '—')}</td><td>${r.workHours ? r.workHours + ' h' : '—'}</td><td>${UI.esc(r.notes)}</td></tr>`).join('')}
        </tbody></table></div>`
        : '<div class="empty-state"><strong>No attendance records found</strong></div>';
    } catch (err) {
      UI.toast(err.message, 'error');
    } finally {
      UI.hideLoader();
    }
  }

  function openMarkAttendanceModal() {
    const opts = teamMembers.map((e) => `<option value="${e.id}">${UI.esc(e.fullName)}</option>`).join('');
    if (!opts) return UI.toast('No team members to mark attendance for.', 'warning');
    const modal = UI.openModal({
      title: 'Mark Team Attendance',
      bodyHtml: `<form id="mgr-att-form"><div class="form-grid">
        <div class="form-group"><label>Team Member</label><select name="employeeId" class="form-control" required>${opts}</select></div>
        <div class="form-group"><label>Date</label><input type="date" name="date" class="form-control" required value="${UI.today()}" /></div>
        <div class="form-group"><label>Status</label><select name="status" class="form-control"><option value="present">Present</option><option value="late">Late</option><option value="half_day">Half Day</option><option value="absent">Absent</option></select></div>
        <div class="form-group"><label>Notes</label><input name="notes" class="form-control" /></div>
        <div class="form-group"><label>Check-In</label><input type="time" name="checkIn" class="form-control" value="09:00" /></div>
        <div class="form-group"><label>Check-Out</label><input type="time" name="checkOut" class="form-control" value="18:00" /></div>
      </div></form>`,
      footerHtml: `<button class="btn btn-secondary" data-close-modal>Cancel</button><button type="submit" form="mgr-att-form" class="btn btn-primary">Save</button>`,
    });
    modal.querySelector('#mgr-att-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = Object.fromEntries(new FormData(e.target).entries());
      fd.employeeId = Number(fd.employeeId);
      try {
        const res = await API.post('/api/attendance', fd);
        UI.toast(res.message, 'success');
        UI.closeModal();
        loadAttendance();
      } catch (err) {
        UI.toast(err.message, 'error');
      }
    });
  }

  async function loadLeaves() {
    try {
      UI.showLoader();
      const res = await API.get('/api/leaves');
      const rows = res.data || [];
      const wrap = document.getElementById('mgr-leaves-table-wrap');
      wrap.innerHTML = rows.length
        ? `<div class="table-wrap"><table class="data-table"><thead><tr><th>Employee</th><th>Type</th><th>Dates</th><th>Days</th><th>Reason</th><th>Status</th><th>Actions</th></tr></thead><tbody>
          ${rows.map((l) => `<tr>
            <td><strong>${UI.esc(l.employeeName)}</strong></td>
            <td>${UI.statusBadge(l.leaveType)}</td>
            <td>${UI.formatDate(l.startDate)} – ${UI.formatDate(l.endDate)}</td>
            <td>${l.days}</td>
            <td style="max-width:220px;">${UI.esc(l.reason)}</td>
            <td>${UI.statusBadge(l.status)}</td>
            <td class="actions-cell">
              ${l.status === 'pending' && l.employeeId !== currentUser.employeeId ? `
                <button class="btn btn-success btn-sm" data-lv="${l.id}" data-dec="approved">Approve</button>
                <button class="btn btn-ghost-danger btn-sm" data-lv="${l.id}" data-dec="rejected">Reject</button>
              ` : UI.esc(l.reviewRemarks || '—')}
            </td>
          </tr>`).join('')}
        </tbody></table></div>`
        : '<div class="empty-state"><strong>No leave requests</strong></div>';

      wrap.querySelectorAll('[data-lv]').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const decision = btn.dataset.dec;
          const ok = await UI.confirmDialog({ title: `${decision === 'approved' ? 'Approve' : 'Reject'} Leave`, message: `Mark this leave request as ${decision}?`, confirmText: decision === 'approved' ? 'Approve' : 'Reject', danger: decision === 'rejected' });
          if (!ok) return;
          try {
            const r = await API.patch(`/api/leaves/${btn.dataset.lv}/review`, { status: decision, reviewRemarks: `Reviewed by ${currentUser.fullName}` });
            UI.toast(r.message, 'success');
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

  function openApplyOwnLeaveModal() {
    const modal = UI.openModal({
      title: 'Apply for Leave',
      bodyHtml: `<form id="own-leave-form">
        <div class="form-group"><label>Leave Type</label><select name="leaveType" class="form-control"><option value="casual">Casual</option><option value="sick">Sick</option><option value="earned">Earned</option><option value="unpaid">Unpaid</option></select></div>
        <div class="form-grid">
          <div class="form-group"><label>Start Date</label><input type="date" name="startDate" class="form-control" required value="${UI.today()}" /></div>
          <div class="form-group"><label>End Date</label><input type="date" name="endDate" class="form-control" required value="${UI.today()}" /></div>
        </div>
        <div class="form-group"><label>Reason</label><textarea name="reason" class="form-control" required minlength="5"></textarea></div>
      </form>`,
      footerHtml: `<button class="btn btn-secondary" data-close-modal>Cancel</button><button type="submit" form="own-leave-form" class="btn btn-primary">Submit Request</button>`,
    });
    modal.querySelector('#own-leave-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      try {
        const res = await API.post('/api/leaves', Object.fromEntries(new FormData(e.target).entries()));
        UI.toast(res.message, 'success');
        UI.closeModal();
        loadLeaves();
      } catch (err) {
        UI.toast(err.message, 'error');
      }
    });
  }

  async function loadPerformance(tab = currentPerfTab) {
    currentPerfTab = tab;
    document.querySelectorAll('#mgr-perf-subtabs .subtab').forEach((b) => b.classList.toggle('active', b.dataset.subtab === tab));
    document.querySelectorAll('#section-performance .subtab-panel').forEach((p) => p.classList.toggle('active', p.id === `mgr-subtab-${tab}`));
    const target = document.getElementById(`mgr-subtab-${tab}`);
    try {
      UI.showLoader();
      if (tab === 'goals') {
        const res = await API.get('/api/performance/goals');
        cachedGoals = res.data || [];
        target.innerHTML = PerfUI.renderGoalsTable(cachedGoals, { canManage: true });
        target.querySelectorAll('[data-edit-goal]').forEach((btn) => {
          btn.addEventListener('click', () => PerfUI.openGoalModal({ employees: teamMembers, goal: cachedGoals.find((g) => g._id === btn.dataset.editGoal), onSaved: () => loadPerformance('goals') }));
        });
      } else if (tab === 'kpis') {
        const res = await API.get('/api/performance/kpis');
        target.innerHTML = PerfUI.renderKpisTable(res.data || []);
      } else if (tab === 'feedback') {
        const res = await API.get('/api/performance/feedback');
        target.innerHTML = PerfUI.renderFeedbackTable(res.data || []);
      } else {
        const res = await API.get('/api/performance/reviews');
        target.innerHTML = PerfUI.renderReviewsTable(res.data || []);
      }
    } catch (err) {
      target.innerHTML = `<div class="card-body"><div class="alert alert-warning">${UI.esc(err.message)}</div></div>`;
    } finally {
      UI.hideLoader();
    }
  }

  async function loadPersonal() {
    const p = currentUser;
    document.getElementById('mgr-profile-body').innerHTML = `
      <dl class="profile-dl">
        <div><dt>Full Name</dt><dd>${UI.esc(p.fullName)}</dd></div>
        <div><dt>Employee Code</dt><dd>${UI.esc(p.employeeCode || '—')}</dd></div>
        <div><dt>Email</dt><dd>${UI.esc(p.email)}</dd></div>
        <div><dt>Department</dt><dd>${UI.esc(p.departmentName || '—')}</dd></div>
        <div><dt>Designation</dt><dd>${UI.esc(p.designation || '—')}</dd></div>
        <div><dt>Join Date</dt><dd>${UI.formatDate(p.joinDate)}</dd></div>
      </dl>`;
    try {
      const res = await API.get('/api/payroll');
      const rows = res.data || [];
      document.getElementById('mgr-salary-table').innerHTML = rows.length
        ? `<div class="table-wrap"><table class="data-table"><thead><tr><th>Period</th><th>Basic</th><th>Gross</th><th>Deductions</th><th>Net Salary</th><th>Status</th></tr></thead><tbody>
          ${rows.map((r) => `<tr><td>${UI.esc(r.payPeriod)}</td><td>${UI.formatCurrency(r.basicSalary)}</td><td>${UI.formatCurrency(r.grossSalary)}</td><td>${UI.formatCurrency(r.totalDeductions)}</td><td><strong>${UI.formatCurrency(r.netSalary)}</strong></td><td>${UI.statusBadge(r.status)}</td></tr>`).join('')}
        </tbody></table></div>`
        : '<div class="empty-state"><strong>No salary slips yet</strong></div>';
    } catch (err) {
      UI.toast(err.message, 'error');
    }
  }

  async function init() {
    UI.initSidebarMobile();
    currentUser = await UI.requireSession(['manager', 'admin']);
    if (!currentUser) return;

    document.getElementById('mgr-att-month').value = UI.currentMonth();
    document.querySelectorAll('.nav-item').forEach((b) => b.addEventListener('click', () => switchSection(b.dataset.section)));
    document.getElementById('logout-btn').addEventListener('click', UI.logout);
    document.getElementById('change-pw-btn').addEventListener('click', UI.openChangePasswordModal);
    document.getElementById('team-search').addEventListener('input', loadTeam);
    document.getElementById('mgr-att-month').addEventListener('change', loadAttendance);
    document.getElementById('mgr-mark-att-btn').addEventListener('click', openMarkAttendanceModal);
    document.getElementById('mgr-apply-own-leave').addEventListener('click', openApplyOwnLeaveModal);

    document.querySelectorAll('#mgr-perf-subtabs .subtab').forEach((b) => b.addEventListener('click', () => loadPerformance(b.dataset.subtab)));
    document.getElementById('mgr-add-goal-btn').addEventListener('click', () => PerfUI.openGoalModal({ employees: teamMembers, onSaved: () => loadPerformance('goals') }));
    document.getElementById('mgr-add-kpi-btn').addEventListener('click', () => PerfUI.openKpiModal({ employees: teamMembers, onSaved: () => loadPerformance('kpis') }));
    document.getElementById('mgr-add-fb-btn').addEventListener('click', () => PerfUI.openFeedbackModal({ employees: teamMembers, defaultType: 'manager', onSaved: () => loadPerformance('feedback') }));
    document.getElementById('mgr-calc-review-btn').addEventListener('click', () => PerfUI.openReviewModal({ employees: teamMembers, onSaved: () => loadPerformance('reviews') }));

    await refreshTeamList();
    await loadOverview();
  }

  init();
})();
