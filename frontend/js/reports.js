async function initReportsPage() {
  const user = requireAuth(["admin"]);
  if (!user) return;
  renderSidebar("reports.html");

  try {
    const deptRes = await apiRequest("/api/departments");
    document.getElementById("reportDepartment").innerHTML =
      '<option value="">All Departments</option>' +
      deptRes.data
        .map(function (dept) {
          return `<option value="${escapeHtml(dept.departmentName)}">${escapeHtml(dept.departmentName)}</option>`;
        })
        .join("");

    await loadEmployeeReport();
    await loadAttendanceReport();
    await loadPerformanceReport();
    await loadSystemLogs("app");
  } catch (error) {
    showAlert(error.message, "danger");
  }

  document.getElementById("reportFilterForm").addEventListener("submit", function (event) {
    event.preventDefault();
    loadAttendanceReport();
  });

  document.getElementById("exportCsvBtn").addEventListener("click", downloadAttendanceCsv);
  document.getElementById("loadAppLogsBtn").addEventListener("click", function () {
    loadSystemLogs("app");
  });
  document.getElementById("loadErrorLogsBtn").addEventListener("click", function () {
    loadSystemLogs("error");
  });
}

function buildReportQueryString() {
  const params = new URLSearchParams();
  const startDate = document.getElementById("reportStartDate").value;
  const endDate = document.getElementById("reportEndDate").value;
  const department = document.getElementById("reportDepartment").value;
  const status = document.getElementById("reportStatus").value;

  if (startDate) params.append("startDate", startDate);
  if (endDate) params.append("endDate", endDate);
  if (department) params.append("department", department);
  if (status) params.append("status", status);
  return params.toString();
}

async function loadEmployeeReport() {
  const response = await apiRequest("/api/reports/employees");
  const summaryEl = document.getElementById("empReportSummary");
  if (summaryEl) {
    summaryEl.textContent = `${response.summary.total} total (${response.summary.active} active, ${response.summary.inactive} inactive)`;
  }

  const tbody = document.getElementById("employeeReportBody");
  if (!tbody) return;

  if (response.data.length === 0) {
    tbody.innerHTML =
      '<tr><td colspan="6" class="text-center text-muted py-3">No employees found.</td></tr>';
    return;
  }

  tbody.innerHTML = response.data
    .map(function (emp) {
      return `
        <tr>
          <td><strong>${escapeHtml(emp.employeeCode)}</strong></td>
          <td>${escapeHtml(emp.fullName)}</td>
          <td>${escapeHtml(emp.department)}</td>
          <td>${escapeHtml(emp.designation)}</td>
          <td>${formatDate(emp.joiningDate)}</td>
          <td>${getStatusBadge(emp.status)}</td>
        </tr>
      `;
    })
    .join("");
}

async function loadAttendanceReport() {
  const query = buildReportQueryString();
  const response = await apiRequest(`/api/reports/attendance?${query}`);

  document.getElementById("repPresent").textContent = response.stats.presentDays;
  document.getElementById("repAbsent").textContent = response.stats.absentDays;
  document.getElementById("repLeave").textContent = response.stats.leaveDays;
  document.getElementById("repPercentage").textContent =
    `${response.stats.attendancePercentage}%`;

  const tbody = document.getElementById("attendanceReportBody");
  if (response.data.length === 0) {
    tbody.innerHTML =
      '<tr><td colspan="6" class="text-center text-muted py-3">No attendance records found.</td></tr>';
    return;
  }

  tbody.innerHTML = response.data
    .map(function (rec) {
      const emp = rec.employeeId || {};
      return `
        <tr>
          <td>${escapeHtml(emp.employeeCode || "-")}</td>
          <td>${escapeHtml(emp.fullName || "-")}</td>
          <td>${escapeHtml(emp.department || "-")}</td>
          <td>${escapeHtml(rec.attendanceDate)}</td>
          <td>${escapeHtml(rec.checkInTime || "-")}</td>
          <td>${getStatusBadge(rec.status)}</td>
        </tr>
      `;
    })
    .join("");
}

async function loadPerformanceReport() {
  const response = await apiRequest("/api/reports/performance");
  const tbody = document.getElementById("performanceReportBody");

  if (response.byEmployee.length === 0) {
    tbody.innerHTML =
      '<tr><td colspan="5" class="text-center text-muted py-3">No performance reviews available.</td></tr>';
    return;
  }

  tbody.innerHTML = response.byEmployee
    .map(function (row) {
      return `
        <tr>
          <td><strong>${escapeHtml(row.employeeCode)}</strong></td>
          <td>${escapeHtml(row.fullName)}</td>
          <td>${escapeHtml(row.department)}</td>
          <td>${row.totalReviews}</td>
          <td>${row.averageCompletion}% / <strong>${row.averageRating} / 5</strong></td>
        </tr>
      `;
    })
    .join("");
}

// Download streamed CSV report using fetch() + Authorization header
async function downloadAttendanceCsv() {
  clearAlert();
  const query = buildReportQueryString();
  const token = getToken();

  try {
    const response = await fetch(`${API_BASE_URL}/api/reports/export-attendance?${query}`, {
      credentials: "include",
      headers: token
        ? {
            Authorization: `Bearer ${token}`
          }
        : {}
    });

    if (!response.ok) {
      throw new Error("Failed to export CSV report.");
    }

    const blob = await response.blob();
    const downloadUrl = window.URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = downloadUrl;
    link.download = `attendance-report-${new Date().toISOString().split("T")[0]}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(downloadUrl);

    showAlert("CSV report exported successfully using Node.js streams.", "success");
  } catch (error) {
    showAlert(error.message, "danger");
  }
}

async function loadSystemLogs(logType) {
  try {
    const response = await apiRequest(`/api/reports/logs?type=${logType}`);
    const viewer = document.getElementById("systemLogViewer");
    const label = document.getElementById("activeLogLabel");
    label.textContent = logType === "error" ? "error.log" : "app.log";
    viewer.textContent = response.data || "No log entries recorded yet.";
  } catch (error) {
    showAlert(error.message, "danger");
  }
}
