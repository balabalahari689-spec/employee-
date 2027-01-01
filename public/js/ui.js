(function (global) {
  function esc(value) {
    if (value === null || value === undefined) return '';
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function initials(name = '') {
    const parts = String(name).trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return 'U';
    return (parts[0][0] + (parts[1]?.[0] || '')).toUpperCase();
  }

  function formatCurrency(num) {
    const val = Number(num) || 0;
    return '₹' + val.toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
  }

  function formatDate(str) {
    if (!str) return '—';
    const d = new Date(str.length === 10 ? `${str}T00:00:00` : str);
    if (Number.isNaN(d.getTime())) return esc(str);
    return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
  }

  function currentMonth() {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  }

  function currentQuarter() {
    const now = new Date();
    return `${now.getFullYear()}-Q${Math.floor(now.getMonth() / 3) + 1}`;
  }

  function today() {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  }

  function statusBadge(status) {
    const s = String(status || '').toLowerCase();
    const label = s.replace(/_/g, ' ');
    let cls = 'badge-slate';
    if (['active', 'present', 'approved', 'completed', 'paid', 'outstanding'].includes(s)) cls = 'badge-green';
    else if (['in_progress', 'processed', 'exceeds expectations', 'manager'].includes(s)) cls = 'badge-blue';
    else if (['pending', 'late', 'half_day', 'meets expectations', 'on_leave', 'draft'].includes(s)) cls = 'badge-amber';
    else if (['inactive', 'absent', 'rejected', 'terminated', 'overdue', 'unsatisfactory', 'needs improvement', 'cancelled'].includes(s)) cls = 'badge-red';
    else if (['admin', 'hr', 'innovation'].includes(s)) cls = 'badge-purple';
    return `<span class="badge ${cls}">${esc(label)}</span>`;
  }

  function progressBar(pct) {
    const val = Math.min(100, Math.max(0, Number(pct) || 0));
    const cls = val >= 80 ? 'green' : val >= 55 ? '' : val >= 35 ? 'amber' : 'red';
    return `
      <div style="display:flex;align-items:center;gap:8px;">
        <div class="progress-bar" style="flex:1;"><div class="progress-fill ${cls}" style="width:${val}%"></div></div>
        <span style="font-size:12px;font-weight:600;min-width:38px;text-align:right;">${val.toFixed(0)}%</span>
      </div>`;
  }

  let loaderCount = 0;
  function showLoader() {
    loaderCount++;
    let el = document.getElementById('global-loader');
    if (!el) {
      el = document.createElement('div');
      el.id = 'global-loader';
      el.className = 'global-loader';
      el.innerHTML = '<div class="spinner"></div>';
      document.body.appendChild(el);
    }
    el.classList.add('active');
  }

  function hideLoader() {
    loaderCount = Math.max(0, loaderCount - 1);
    if (loaderCount === 0) {
      const el = document.getElementById('global-loader');
      if (el) el.classList.remove('active');
    }
  }

  function toast(message, type = 'info', duration = 3800) {
    let container = document.getElementById('toast-container');
    if (!container) {
      container = document.createElement('div');
      container.id = 'toast-container';
      container.className = 'toast-container';
      document.body.appendChild(container);
    }
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.innerHTML = `<div style="flex:1;">${esc(message)}</div>`;
    container.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transition = 'opacity 0.25s';
      setTimeout(() => el.remove(), 260);
    }, duration);
  }

  function openModal({ title, bodyHtml, footerHtml = '', size = '', onOpen = null }) {
    closeModal();
    const backdrop = document.createElement('div');
    backdrop.id = 'active-modal';
    backdrop.className = 'modal-backdrop open';
    backdrop.innerHTML = `
      <div class="modal ${size ? 'modal-' + size : ''}" role="dialog" aria-modal="true">
        <div class="modal-header">
          <h3>${esc(title)}</h3>
          <button type="button" class="modal-close" data-close-modal aria-label="Close">&times;</button>
        </div>
        <div class="modal-body">${bodyHtml}</div>
        ${footerHtml ? `<div class="modal-footer">${footerHtml}</div>` : ''}
      </div>
    `;
    document.body.appendChild(backdrop);

    backdrop.querySelectorAll('[data-close-modal]').forEach((btn) => btn.addEventListener('click', closeModal));
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) closeModal();
    });
    if (onOpen) onOpen(backdrop);
    return backdrop;
  }

  function closeModal() {
    const existing = document.getElementById('active-modal');
    if (existing) existing.remove();
  }

  function confirmDialog({ title = 'Confirm Action', message, confirmText = 'Confirm', danger = false }) {
    return new Promise((resolve) => {
      const backdrop = openModal({
        title,
        size: 'sm',
        bodyHtml: `<p style="margin:0;color:#334155;font-size:14px;">${esc(message)}</p>`,
        footerHtml: `
          <button type="button" class="btn btn-secondary" data-cancel-confirm>Cancel</button>
          <button type="button" class="btn ${danger ? 'btn-danger' : 'btn-primary'}" data-ok-confirm>${esc(confirmText)}</button>
        `,
      });
      const finish = (val) => {
        closeModal();
        resolve(val);
      };
      backdrop.querySelector('[data-cancel-confirm]').addEventListener('click', () => finish(false));
      backdrop.querySelector('[data-ok-confirm]').addEventListener('click', () => finish(true));
      backdrop.querySelector('[data-close-modal]').addEventListener('click', () => finish(false));
    });
  }

  function initSidebarMobile() {
    const sidebar = document.getElementById('sidebar');
    const overlay = document.getElementById('sidebar-overlay');
    const toggle = document.getElementById('mobile-menu-btn');
    if (!sidebar || !toggle) return;

    const close = () => {
      sidebar.classList.remove('open');
      overlay?.classList.remove('open');
    };
    toggle.addEventListener('click', () => {
      sidebar.classList.toggle('open');
      overlay?.classList.toggle('open');
    });
    overlay?.addEventListener('click', close);
    sidebar.querySelectorAll('.nav-item').forEach((item) => item.addEventListener('click', close));
  }

  function renderDbBadges(mongoStatus) {
    const container = document.getElementById('db-status-chips');
    if (!container) return;
    const mongoOk = mongoStatus?.connected;
    const mongoLabel = mongoOk ? 'MongoDB Atlas' : mongoStatus?.configured ? 'MongoDB Offline' : 'MongoDB Unset';
    container.innerHTML = `
      <span class="db-chip hide-mobile" title="SQLite local database connected">
        <span class="db-dot ok"></span> SQLite
      </span>
      <span class="db-chip hide-mobile" title="${esc(mongoStatus?.lastError || 'Connected to ' + (mongoStatus?.database || ''))}">
        <span class="db-dot ${mongoOk ? 'ok' : 'warn'}"></span> ${esc(mongoLabel)}
      </span>
    `;
  }

  function showMongoBannerIfNeeded(containerId, mongoStatus) {
    const el = document.getElementById(containerId);
    if (!el) return;
    if (mongoStatus?.connected) {
      el.innerHTML = '';
      return;
    }
    el.innerHTML = `
      <div class="alert alert-warning">
        <div>
          <strong>MongoDB Atlas is not connected yet.</strong>
          ${esc(mongoStatus?.lastError || 'Set MONGODB_URI in your .env file')} — SQLite modules (employees, departments, attendance, leave, payroll) are active. Goals, KPIs, feedback, performance reviews, and activity logs will activate once MongoDB connects.
        </div>
      </div>
    `;
  }

  const charts = {};
  function renderChart(canvasId, config) {
    if (charts[canvasId]) {
      charts[canvasId].destroy();
      delete charts[canvasId];
    }
    const canvas = document.getElementById(canvasId);
    if (!canvas || typeof Chart === 'undefined') return null;
    charts[canvasId] = new Chart(canvas.getContext('2d'), config);
    return charts[canvasId];
  }

  function openChangePasswordModal() {
    const modal = openModal({
      title: 'Change Password',
      size: 'sm',
      bodyHtml: `
        <form id="change-pw-form">
          <div class="form-group">
            <label>Current Password</label>
            <input type="password" name="currentPassword" class="form-control" required />
          </div>
          <div class="form-group">
            <label>New Password</label>
            <input type="password" name="newPassword" class="form-control" minlength="8" required placeholder="Min 8 chars, A-Z, a-z, 0-9" />
          </div>
          <div class="form-group">
            <label>Confirm New Password</label>
            <input type="password" name="confirmPassword" class="form-control" minlength="8" required />
          </div>
        </form>
      `,
      footerHtml: `
        <button type="button" class="btn btn-secondary" data-close-modal>Cancel</button>
        <button type="submit" form="change-pw-form" class="btn btn-primary">Update Password</button>
      `,
    });

    modal.querySelector('#change-pw-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      if (fd.get('newPassword') !== fd.get('confirmPassword')) {
        return toast('New passwords do not match.', 'error');
      }
      try {
        showLoader();
        const res = await API.post('/api/auth/change-password', {
          currentPassword: fd.get('currentPassword'),
          newPassword: fd.get('newPassword'),
        });
        toast(res.message, 'success');
        closeModal();
      } catch (err) {
        toast(err.message, 'error');
      } finally {
        hideLoader();
      }
    });
  }

  async function logout() {
    try {
      await API.post('/api/auth/logout');
    } catch (_err) {
      // redirect anyway
    }
    window.location.href = '/pages/login.html';
  }

  async function requireSession(expectedRoles = []) {
    try {
      const res = await API.get('/api/auth/me');
      const user = res.user;
      if (expectedRoles.length > 0 && !expectedRoles.includes(user.role)) {
        const redirectMap = {
          admin: '/pages/admin.html',
          manager: '/pages/manager.html',
          employee: '/pages/employee.html',
        };
        window.location.href = redirectMap[user.role] || '/pages/login.html';
        return null;
      }
      const nameEl = document.getElementById('sidebar-user-name');
      const roleEl = document.getElementById('sidebar-user-role');
      const avatarEl = document.getElementById('sidebar-user-avatar');
      if (nameEl) nameEl.textContent = user.fullName || user.email;
      if (roleEl) roleEl.textContent = user.role === 'admin' ? 'Admin / HR' : user.role.charAt(0).toUpperCase() + user.role.slice(1);
      if (avatarEl) avatarEl.textContent = initials(user.fullName || user.email);
      return user;
    } catch (_err) {
      window.location.href = '/pages/login.html';
      return null;
    }
  }

  global.UI = {
    esc,
    initials,
    formatCurrency,
    formatDate,
    currentMonth,
    currentQuarter,
    today,
    statusBadge,
    progressBar,
    showLoader,
    hideLoader,
    toast,
    openModal,
    closeModal,
    confirmDialog,
    initSidebarMobile,
    renderDbBadges,
    showMongoBannerIfNeeded,
    renderChart,
    openChangePasswordModal,
    logout,
    requireSession,
  };
})(window);
