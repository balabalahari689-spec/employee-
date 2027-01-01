(function () {
  const form = document.getElementById('login-form');
  const emailInput = document.getElementById('email');
  const passwordInput = document.getElementById('password');
  const rememberInput = document.getElementById('rememberMe');
  const toggleBtn = document.getElementById('toggle-password');
  const eyeIcon = document.getElementById('eye-icon');
  const alertBox = document.getElementById('login-alert');
  const submitBtn = document.getElementById('login-submit');
  const forgotLink = document.getElementById('forgot-password-link');

  function showAlert(msg, type = 'error') {
    alertBox.style.display = 'flex';
    alertBox.className = `alert alert-${type}`;
    alertBox.textContent = msg;
  }

  function clearAlert() {
    alertBox.style.display = 'none';
    alertBox.textContent = '';
  }

  // Show message if redirected after session expiry
  const params = new URLSearchParams(window.location.search);
  if (params.get('reason') === 'session_expired') {
    showAlert('Your session expired. Please sign in again.', 'warning');
  }

  // If already logged in, redirect automatically to the user's dashboard
  (async function checkExistingSession() {
    try {
      await API.ensureCsrfToken();
      const res = await API.get('/api/auth/me', null, { skipAuthRedirect: true });
      if (res?.user?.role) {
        const redirectMap = {
          admin: '/pages/admin.html',
          manager: '/pages/manager.html',
          employee: '/pages/employee.html',
        };
        window.location.href = redirectMap[res.user.role] || '/pages/employee.html';
      }
    } catch (_err) {
      // Not logged in — stay on login page
    }
  })();

  // Show / hide password toggle
  toggleBtn.addEventListener('click', () => {
    const isPassword = passwordInput.type === 'password';
    passwordInput.type = isPassword ? 'text' : 'password';
    toggleBtn.setAttribute('aria-label', isPassword ? 'Hide password' : 'Show password');
    eyeIcon.innerHTML = isPassword
      ? `<path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path><line x1="1" y1="1" x2="23" y2="23"></line>`
      : `<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle>`;
  });

  // Demo quick-fill buttons
  document.querySelectorAll('.demo-cred-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      emailInput.value = btn.dataset.email;
      passwordInput.value = btn.dataset.pass;
      clearAlert();
    });
  });

  // Submit login
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearAlert();

    const email = emailInput.value.trim();
    const password = passwordInput.value;
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return showAlert('Please enter a valid email address.');
    }
    if (!password) {
      return showAlert('Please enter your password.');
    }

    submitBtn.disabled = true;
    submitBtn.textContent = 'Signing in...';
    try {
      const res = await API.post(
        '/api/auth/login',
        { email, password, rememberMe: rememberInput.checked },
        { skipAuthRedirect: true }
      );
      if (res.csrfToken) API.setCsrfToken(res.csrfToken);
      showAlert('Login successful! Redirecting...', 'success');
      window.location.href = res.redirectUrl;
    } catch (err) {
      showAlert(err.message || 'Unable to sign in. Please verify your credentials.');
      submitBtn.disabled = false;
      submitBtn.textContent = 'Sign In';
    }
  });

  // Forgot password modal with dev token reset flow
  forgotLink.addEventListener('click', (e) => {
    e.preventDefault();
    const modal = UI.openModal({
      title: 'Reset Your Password',
      size: 'sm',
      bodyHtml: `
        <p style="margin:0 0 14px;color:#475569;font-size:13.5px;">
          Enter your registered email address to request a password reset token.
        </p>
        <div id="fp-alert" style="display:none;"></div>
        <form id="fp-request-form">
          <div class="form-group">
            <label for="fp-email">Email Address</label>
            <input type="email" id="fp-email" class="form-control" required placeholder="name@company.com" value="${UI.esc(emailInput.value)}" />
          </div>
          <button type="submit" class="btn btn-primary btn-block">Request Reset Token</button>
        </form>
        <form id="fp-reset-form" style="display:none;margin-top:16px;padding-top:14px;border-top:1px solid #e2e8f0;">
          <div class="form-group">
            <label for="fp-token">Reset Token</label>
            <input type="text" id="fp-token" class="form-control" required />
          </div>
          <div class="form-group">
            <label for="fp-new-pass">New Password</label>
            <input type="password" id="fp-new-pass" class="form-control" minlength="8" required placeholder="Min 8 chars, A-Z, a-z, 0-9" />
          </div>
          <button type="submit" class="btn btn-success btn-block">Reset Password</button>
        </form>
      `,
    });

    const fpAlert = modal.querySelector('#fp-alert');
    const setFpAlert = (msg, type = 'info') => {
      fpAlert.style.display = 'flex';
      fpAlert.className = `alert alert-${type}`;
      fpAlert.textContent = msg;
    };

    modal.querySelector('#fp-request-form').addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const email = modal.querySelector('#fp-email').value.trim();
      try {
        const res = await API.post('/api/auth/forgot-password', { email }, { skipAuthRedirect: true });
        setFpAlert(res.message, 'success');
        const resetForm = modal.querySelector('#fp-reset-form');
        resetForm.style.display = 'block';
        if (res.devResetToken) {
          modal.querySelector('#fp-token').value = res.devResetToken;
          setFpAlert(`${res.message} (Development mode token auto-filled below.)`, 'info');
        }
      } catch (err) {
        setFpAlert(err.message, 'error');
      }
    });

    modal.querySelector('#fp-reset-form').addEventListener('submit', async (ev) => {
      ev.preventDefault();
      try {
        const res = await API.post(
          '/api/auth/reset-password',
          {
            token: modal.querySelector('#fp-token').value.trim(),
            newPassword: modal.querySelector('#fp-new-pass').value,
          },
          { skipAuthRedirect: true }
        );
        UI.toast(res.message, 'success');
        UI.closeModal();
        showAlert(res.message, 'success');
      } catch (err) {
        setFpAlert(err.message, 'error');
      }
    });
  });
})();
