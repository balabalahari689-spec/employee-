// Keep Chart.js instances so we can destroy them before re-rendering
let attendanceChartInstance = null;
let departmentChartInstance = null;
let performanceChartInstance = null;

// Load Admin Dashboard metrics and charts
async function loadAdminDashboard() {
  const user = requireAuth(["admin"]);
  if (!user) return;
  renderSidebar("admin-dashboard.html");

  try {
    const response = await apiRequest("/api/reports/dashboard");
    const data = response.data;

    document.getElementById("dashboardDate").textContent = `Today: ${data.date}`;
    document.getElementById("totalEmployees").textContent = data.employees.total;
    document.getElementById("activeEmployees").textContent = data.employees.active;
    document.getElementById("inactiveEmployees").textContent = data.employees.inactive;
    document.getElementById("totalUsers").textContent = data.users ? data.users.total : 0;
    document.getElementById("totalAttendanceRecords").textContent = data.attendance
      ? data.attendance.totalRecords
      : 0;
    document.getElementById("todayPresent").textContent = data.todayAttendance.present;
    document.getElementById("todayAbsent").textContent = data.todayAttendance.absent;
    document.getElementById("todayLeave").textContent = data.todayAttendance.leave;
    document.getElementById("totalPerformanceRecords").textContent =
      data.performance.totalReviews || 0;
    document.getElementById("avgPerformance").textContent = `${data.performance.averageRating} / 5`;
    document.getElementById("totalDepartments").textContent = data.departments
      ? data.departments.total
      : 0;
    document.getElementById("totalDesignations").textContent = data.departments
      ? data.departments.designations
      : 0;

    renderAttendanceChart(data.charts.attendanceOverview);
    renderDepartmentChart(data.charts.departmentDistribution);
    renderPerformanceChart(data.charts.employeePerformanceOverview);
  } catch (error) {
    showAlert(error.message, "danger");
  }
}

// Chart 1: Attendance Overview (Doughnut)
function renderAttendanceChart(overview) {
  const canvas = document.getElementById("attendanceChart");
  if (!canvas || typeof Chart === "undefined") return;

  if (attendanceChartInstance) {
    attendanceChartInstance.destroy();
  }

  attendanceChartInstance = new Chart(canvas, {
    type: "doughnut",
    data: {
      labels: ["Present", "Absent", "Leave"],
      datasets: [
        {
          data: [overview.presentDays || 0, overview.absentDays || 0, overview.leaveDays || 0],
          backgroundColor: ["#16a34a", "#dc2626", "#f59e0b"]
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { position: "bottom" }
      }
    }
  });
}

// Chart 2: Department-wise Employee Distribution (Bar)
function renderDepartmentChart(departments) {
  const canvas = document.getElementById("departmentChart");
  if (!canvas || typeof Chart === "undefined") return;

  if (departmentChartInstance) {
    departmentChartInstance.destroy();
  }

  const labels = departments.map(function (item) {
    return item.department;
  });
  const counts = departments.map(function (item) {
    return item.count;
  });

  departmentChartInstance = new Chart(canvas, {
    type: "bar",
    data: {
      labels: labels.length > 0 ? labels : ["No Data"],
      datasets: [
        {
          label: "Employees",
          data: counts.length > 0 ? counts : [0],
          backgroundColor: "#2563eb"
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        y: {
          beginAtZero: true,
          ticks: { precision: 0 }
        }
      },
      plugins: {
        legend: { display: false }
      }
    }
  });
}

// Chart 3: Employee Performance Overview (Bar)
function renderPerformanceChart(perfList) {
  const canvas = document.getElementById("performanceChart");
  if (!canvas || typeof Chart === "undefined") return;

  if (performanceChartInstance) {
    performanceChartInstance.destroy();
  }

  const labels = perfList.map(function (item) {
    return item.fullName;
  });
  const ratings = perfList.map(function (item) {
    return item.averageRating;
  });

  performanceChartInstance = new Chart(canvas, {
    type: "bar",
    data: {
      labels: labels.length > 0 ? labels : ["No Reviews Yet"],
      datasets: [
        {
          label: "Average Rating (out of 5)",
          data: ratings.length > 0 ? ratings : [0],
          backgroundColor: "#0284c7"
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        y: {
          beginAtZero: true,
          max: 5
        }
      },
      plugins: {
        legend: { display: false }
      }
    }
  });
}

// Load Employee Dashboard metrics
async function loadEmployeeDashboard() {
  const user = requireAuth(["employee"]);
  if (!user) return;
  renderSidebar("employee-dashboard.html");

  document.getElementById("welcomeMessage").textContent = `Welcome, ${user.name}`;

  try {
    const profileRes = await apiRequest("/api/auth/me");
    const profile = profileRes.data;
    const emp = profile.employee;

    document.getElementById("empProfileName").textContent = emp ? emp.fullName : profile.name;
    document.getElementById("empProfileCode").textContent = emp ? emp.employeeCode : "-";
    document.getElementById("empProfileEmail").textContent = profile.email;
    document.getElementById("empProfileDept").textContent = emp ? emp.department : "-";
    document.getElementById("empProfileDesig").textContent = emp ? emp.designation : "-";
    document.getElementById("empProfileJoining").textContent = emp ? formatDate(emp.joiningDate) : "-";
    document.getElementById("empProfileStatus").innerHTML = emp
      ? getStatusBadge(emp.status)
      : '<span class="badge bg-secondary">Not Linked</span>';

    const attendanceRes = await apiRequest("/api/attendance/my-attendance");
    const performanceRes = await apiRequest("/api/performance/my-performance");

    document.getElementById("empTodayDate").textContent = attendanceRes.today;
    document.getElementById("empPresentDays").textContent = attendanceRes.stats.presentDays;
    document.getElementById("empAbsentDays").textContent = attendanceRes.stats.absentDays;
    document.getElementById("empAttendancePct").textContent =
      `${attendanceRes.stats.attendancePercentage}%`;
    document.getElementById("empAvgRating").textContent =
      `${performanceRes.summary.averageRating} / 5`;

    const statusBadgeEl = document.getElementById("empTodayStatus");
    const quickMarkBtn = document.getElementById("quickMarkBtn");

    if (attendanceRes.markedToday && attendanceRes.todayRecord) {
      statusBadgeEl.innerHTML = getStatusBadge(attendanceRes.todayRecord.status);
      quickMarkBtn.disabled = true;
      quickMarkBtn.textContent = "Already Marked Today";
    } else {
      statusBadgeEl.innerHTML = '<span class="badge bg-secondary">Not Marked Yet</span>';
      quickMarkBtn.disabled = false;
      quickMarkBtn.textContent = "Mark Attendance (Present)";
    }

    // Populate recent attendance table (top 5)
    const recentBody = document.getElementById("recentAttendanceBody");
    const recentRecords = attendanceRes.data.slice(0, 5);
    if (recentRecords.length === 0) {
      recentBody.innerHTML =
        '<tr><td colspan="4" class="text-center text-muted py-3">No attendance records yet.</td></tr>';
    } else {
      recentBody.innerHTML = recentRecords
        .map(function (rec) {
          return `
            <tr>
              <td>${escapeHtml(rec.attendanceDate)}</td>
              <td>${escapeHtml(rec.checkInTime || "-")}</td>
              <td>${getStatusBadge(rec.status)}</td>
              <td>${escapeHtml(rec.remarks || "-")}</td>
            </tr>
          `;
        })
        .join("");
    }

    // Populate recent performance reviews table (top 5)
    const perfBody = document.getElementById("recentPerformanceBody");
    const recentPerf = performanceRes.data.slice(0, 5);
    if (perfBody) {
      if (recentPerf.length === 0) {
        perfBody.innerHTML =
          '<tr><td colspan="5" class="text-center text-muted py-3">No performance reviews yet.</td></tr>';
      } else {
        perfBody.innerHTML = recentPerf
          .map(function (rec) {
            return `
              <tr>
                <td><strong>${escapeHtml(rec.taskName)}</strong></td>
                <td>${rec.completionPercentage}%</td>
                <td><span class="badge bg-info text-dark">${rec.rating} / 5</span></td>
                <td>${escapeHtml(rec.feedback || "-")}</td>
                <td>${formatDate(rec.reviewDate)}</td>
              </tr>
            `;
          })
          .join("");
      }
    }
  } catch (error) {
    showAlert(error.message, "danger");
  }
}

// Quick Mark Attendance action from employee dashboard
async function quickMarkAttendance() {
  clearAlert();
  try {
    const response = await apiRequest("/api/attendance/mark", {
      method: "POST",
      body: { status: "Present", remarks: "Marked from employee dashboard" }
    });
    showAlert(response.message, "success");
    await loadEmployeeDashboard();
  } catch (error) {
    showAlert(error.message, "danger");
  }
}
