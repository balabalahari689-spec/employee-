// Check login status and role authorization on protected pages
function requireAuth(allowedRoles) {
  const token = getToken();
  const user = getStoredUser();

  if (!token || !user) {
    window.location.href = "login.html";
    return null;
  }

  if (allowedRoles && allowedRoles.length > 0 && !allowedRoles.includes(user.role)) {
    // Redirect unauthorized users to their own dashboard
    if (user.role === "admin") {
      window.location.href = "admin-dashboard.html";
    } else {
      window.location.href = "employee-dashboard.html";
    }
    return null;
  }

  return user;
}

// Clear HttpOnly cookie on server, clear local session, and return to login page
async function logoutUser() {
  try {
    await fetch(`${API_BASE_URL}/api/auth/logout`, {
      method: "POST",
      credentials: "include"
    });
  } catch (error) {
    // Proceed with local logout even if network call fails
  }
  localStorage.removeItem("sem_token");
  localStorage.removeItem("sem_user");
  window.location.href = "login.html";
}

// Handle login form submission on login.html
async function handleLoginSubmit(event) {
  event.preventDefault();
  clearAlert();

  const emailInput = document.getElementById("email");
  const passwordInput = document.getElementById("password");
  const submitButton = document.getElementById("loginButton");

  const email = emailInput.value.trim();
  const password = passwordInput.value;

  if (!email || !password) {
    showAlert("Please enter both email and password.", "warning");
    return;
  }

  submitButton.disabled = true;
  submitButton.textContent = "Signing in...";

  try {
    const response = await apiRequest("/api/auth/login", {
      method: "POST",
      body: { email: email, password: password }
    });

    // Save JWT token and user details for subsequent API requests
    localStorage.setItem("sem_token", response.token);
    localStorage.setItem("sem_user", JSON.stringify(response.user));

    // Redirect based on role
    if (response.user.role === "admin") {
      window.location.href = "admin-dashboard.html";
    } else {
      window.location.href = "employee-dashboard.html";
    }
  } catch (error) {
    showAlert(error.message, "danger");
    submitButton.disabled = false;
    submitButton.textContent = "Login";
  }
}

// Check API & database status badge on login page
async function checkServerHealth() {
  const statusEl = document.getElementById("serverStatus");
  if (!statusEl) {
    return;
  }

  try {
    const response = await fetch(`${API_BASE_URL}/api/health`);
    const result = await response.json();
    const mongoStatus = result.databases ? result.databases.mongodb : "unknown";

    if (mongoStatus === "connected") {
      statusEl.innerHTML =
        '<span class="badge bg-success">Server Online</span> <span class="badge bg-primary">MongoDB Connected</span> <span class="badge bg-info text-dark">SQLite Ready</span>';
    } else {
      statusEl.innerHTML =
        '<span class="badge bg-success">Server Online</span> <span class="badge bg-warning text-dark">MongoDB Atlas Not Connected (whitelist IP in Atlas)</span> <span class="badge bg-info text-dark">SQLite Ready</span>';
    }
  } catch (error) {
    statusEl.innerHTML = '<span class="badge bg-danger">Backend Server Offline</span>';
  }
}

// Initialize login page events if we are on login.html
document.addEventListener("DOMContentLoaded", function () {
  const loginForm = document.getElementById("loginForm");
  if (loginForm) {
    // If already logged in, send directly to dashboard
    const existingUser = getStoredUser();
    const existingToken = getToken();
    if (existingToken && existingUser) {
      window.location.href =
        existingUser.role === "admin" ? "admin-dashboard.html" : "employee-dashboard.html";
      return;
    }

    loginForm.addEventListener("submit", handleLoginSubmit);
    checkServerHealth();
  }
});
