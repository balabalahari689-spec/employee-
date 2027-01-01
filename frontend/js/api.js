// Automatically point to the Express backend on port 5000
const API_BASE_URL =
  window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1"
    ? window.location.port === "5000"
      ? ""
      : "http://localhost:5000"
    : "";

// Safely escape text before inserting into HTML tables
function escapeHtml(text) {
  if (text === null || text === undefined) {
    return "";
  }
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// Get JWT token from localStorage
function getToken() {
  return localStorage.getItem("sem_token");
}

// Get saved user object from localStorage
function getStoredUser() {
  const rawUser = localStorage.getItem("sem_user");
  if (!rawUser) {
    return null;
  }
  try {
    return JSON.parse(rawUser);
  } catch (error) {
    return null;
  }
}

// Show or hide the optional loading indicator on the page
function setLoading(isLoading) {
  const indicator = document.getElementById("loadingIndicator");
  if (indicator) {
    indicator.style.display = isLoading ? "flex" : "none";
  }
}

// Show a Bootstrap success, error, warning, or info alert banner
function showAlert(message, type) {
  const container = document.getElementById("alertContainer");
  if (!container) {
    return;
  }

  const alertType = type || "danger";
  container.innerHTML = `
    <div class="alert alert-${alertType} alert-dismissible fade show" role="alert">
      ${escapeHtml(message)}
      <button type="button" class="btn-close" data-bs-dismiss="alert" aria-label="Close"></button>
    </div>
  `;
  // Scroll smoothly to top so the user always sees success or error messages
  window.scrollTo({ top: 0, behavior: "smooth" });
}

// Clear alert banner
function clearAlert() {
  const container = document.getElementById("alertContainer");
  if (container) {
    container.innerHTML = "";
  }
}

// Reusable fetch() wrapper that attaches JWT token and handles errors
async function apiRequest(endpoint, options) {
  const config = options || {};
  const headers = Object.assign(
    {
      "Content-Type": "application/json"
    },
    config.headers || {}
  );

  const token = getToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  setLoading(true);
  try {
    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
      method: config.method || "GET",
      headers: headers,
      credentials: "include",
      body: config.body ? JSON.stringify(config.body) : undefined
    });

    const data = await response.json().catch(function () {
      return { success: false, message: "Invalid server response." };
    });

    // If token expired or unauthorized on a protected page, clear session and redirect
    if (response.status === 401 && endpoint !== "/api/auth/login") {
      localStorage.removeItem("sem_token");
      localStorage.removeItem("sem_user");
      window.location.href = "login.html";
      throw new Error(data.message || "Session expired. Please log in again.");
    }

    if (!response.ok) {
      throw new Error(data.message || `Request failed with status ${response.status}`);
    }

    return data;
  } finally {
    setLoading(false);
  }
}

// Format ISO date string nicely (YYYY-MM-DD)
function formatDate(dateValue) {
  if (!dateValue) {
    return "-";
  }
  const date = new Date(dateValue);
  if (isNaN(date.getTime())) {
    return String(dateValue);
  }
  return date.toISOString().split("T")[0];
}

// Format currency in INR/generic numeric style
function formatSalary(value) {
  const num = Number(value || 0);
  return num.toLocaleString("en-IN", { minimumFractionDigits: 0, maximumFractionDigits: 2 });
}

// Build status badge HTML
function getStatusBadge(status) {
  if (status === "Active" || status === "Present") {
    return `<span class="badge bg-success">${escapeHtml(status)}</span>`;
  }
  if (status === "Inactive" || status === "Absent") {
    return `<span class="badge bg-danger">${escapeHtml(status)}</span>`;
  }
  if (status === "Leave") {
    return `<span class="badge bg-warning text-dark">${escapeHtml(status)}</span>`;
  }
  return `<span class="badge bg-secondary">${escapeHtml(status || "-")}</span>`;
}

// Render the left sidebar navigation based on user role
function renderSidebar(activePage) {
  const sidebarEl = document.getElementById("sidebarNav");
  const userInfoEl = document.getElementById("topbarUserInfo");
  const user = getStoredUser();

  if (!sidebarEl || !user) {
    return;
  }

  let links = [];
  if (user.role === "admin") {
    links = [
      { href: "admin-dashboard.html", label: "Dashboard" },
      { href: "employees.html", label: "Employees" },
      { href: "add-employee.html", label: "Add Employee" },
      { href: "users.html", label: "Users" },
      { href: "attendance.html", label: "Attendance" },
      { href: "performance.html", label: "Performance" },
      { href: "departments.html", label: "Departments" },
      { href: "designations.html", label: "Designations" },
      { href: "reports.html", label: "Reports & Logs" },
      { href: "profile.html", label: "My Profile" }
    ];
  } else {
    links = [
      { href: "employee-dashboard.html", label: "Dashboard" },
      { href: "my-attendance.html", label: "My Attendance" },
      { href: "my-performance.html", label: "My Performance" },
      { href: "profile.html", label: "My Profile" }
    ];
  }

  let navHtml = "";
  for (let i = 0; i < links.length; i++) {
    const link = links[i];
    const isActive = activePage === link.href ? "active" : "";
    navHtml += `
      <li class="nav-item">
        <a class="nav-link ${isActive}" href="${link.href}">${link.label}</a>
      </li>
    `;
  }

  sidebarEl.innerHTML = navHtml;

  if (userInfoEl) {
    const roleLabel = user.role === "admin" ? "Admin" : "Employee";
    userInfoEl.innerHTML = `
      <span class="me-3 text-muted small">
        <strong>${escapeHtml(user.name)}</strong> (${roleLabel})
      </span>
      <button type="button" class="btn btn-outline-danger btn-sm" id="logoutButton">
        Logout
      </button>
    `;

    const logoutBtn = document.getElementById("logoutButton");
    if (logoutBtn) {
      logoutBtn.addEventListener("click", logoutUser);
    }
  }
}

// Check URL query parameter helper
function getQueryParam(name) {
  const params = new URLSearchParams(window.location.search);
  return params.get(name);
}
