let editAttendanceModal = null;
let loadedAttendanceRecords = [];

// ==================== EMPLOYEE: MY ATTENDANCE PAGE ====================
async function initMyAttendancePage() {
  const user = requireAuth(["employee"]);
  if (!user) return;
  renderSidebar("my-attendance.html");

  await loadMyAttendanceData();

  const markBtn = document.getElementById("markAttendanceBtn");
  markBtn.addEventListener("click", async function () {
    clearAlert();
    const status = document.getElementById("attendanceStatusSelect").value;
    const remarks = document.getElementById("attendanceRemarks").value.trim();

    try {
      const response = await apiRequest("/api/attendance/mark", {
        method: "POST",
        body: { status: status, remarks: remarks }
      });
      showAlert(response.message, "success");
      document.getElementById("attendanceRemarks").value = "";
      await loadMyAttendanceData();
    } catch (error) {
      showAlert(error.message, "danger");
    }
  });
}

async function loadMyAttendanceData() {
  try {
    const response = await apiRequest("/api/attendance/my-attendance");

    document.getElementById("todayDateDisplay").textContent = response.today;
    document.getElementById("statPresentDays").textContent = response.stats.presentDays;
    document.getElementById("statAbsentDays").textContent = response.stats.absentDays;
    document.getElementById("statLeaveDays").textContent = response.stats.leaveDays;
    document.getElementById("statAttendancePct").textContent =
      `${response.stats.attendancePercentage}%`;

    const statusTextEl = document.getElementById("todayAttendanceStatus");
    const markBtn = document.getElementById("markAttendanceBtn");

    if (response.markedToday && response.todayRecord) {
      statusTextEl.innerHTML =
        `Marked as ${getStatusBadge(response.todayRecord.status)} ` +
        (response.todayRecord.checkInTime
          ? `at <strong>${escapeHtml(response.todayRecord.checkInTime)}</strong>`
          : "");
      markBtn.disabled = true;
      markBtn.textContent = "Attendance Already Marked";
    } else {
      statusTextEl.innerHTML = '<span class="badge bg-secondary">Not Marked Yet</span>';
      markBtn.disabled = false;
      markBtn.textContent = "Mark Attendance";
    }

    const tbody = document.getElementById("myAttendanceTableBody");
    if (response.data.length === 0) {
      tbody.innerHTML =
        '<tr><td colspan="4" class="text-center text-muted py-4">No attendance records found.</td></tr>';
      return;
    }

    tbody.innerHTML = response.data
      .map(function (record) {
        return `
          <tr>
            <td>${escapeHtml(record.attendanceDate)}</td>
            <td>${escapeHtml(record.checkInTime || "-")}</td>
            <td>${getStatusBadge(record.status)}</td>
            <td>${escapeHtml(record.remarks || "-")}</td>
          </tr>
        `;
      })
      .join("");
  } catch (error) {
    showAlert(error.message, "danger");
  }
}

// ==================== ADMIN: ATTENDANCE MANAGEMENT PAGE ====================
async function initAdminAttendancePage() {
  const user = requireAuth(["admin"]);
  if (!user) return;
  renderSidebar("attendance.html");

  const modalEl = document.getElementById("editAttendanceModal");
  if (modalEl && typeof bootstrap !== "undefined") {
    editAttendanceModal = new bootstrap.Modal(modalEl);
  }

  // Set default date input on manual mark form to today
  const todayStr = new Date().toISOString().split("T")[0];
  document.getElementById("manualDate").value = todayStr;

  try {
    await loadAttendanceDropdowns();
    await loadAttendanceSummary();
    await loadAllAttendance();
  } catch (error) {
    showAlert(error.message, "danger");
  }

  document.getElementById("attendanceFilterForm").addEventListener("submit", function (event) {
    event.preventDefault();
    loadAllAttendance();
  });

  document.getElementById("resetAttendanceFilters").addEventListener("click", function () {
    document.getElementById("filterEmployee").value = "";
    document.getElementById("filterDepartment").value = "";
    document.getElementById("filterDate").value = "";
    document.getElementById("filterStatus").value = "";
    loadAllAttendance();
  });

  document.getElementById("manualAttendanceForm").addEventListener("submit", async function (e) {
    e.preventDefault();
    clearAlert();
    try {
      const response = await apiRequest("/api/attendance", {
        method: "POST",
        body: {
          employeeId: document.getElementById("manualEmployeeId").value,
          attendanceDate: document.getElementById("manualDate").value,
          status: document.getElementById("manualStatus").value,
          remarks: document.getElementById("manualRemarks").value.trim()
        }
      });
      showAlert(response.message, "success");
      document.getElementById("manualRemarks").value = "";
      await loadAttendanceSummary();
      await loadAllAttendance();
    } catch (error) {
      showAlert(error.message, "danger");
    }
  });

  document.getElementById("editAttendanceForm").addEventListener("submit", async function (e) {
    e.preventDefault();
    const recordId = document.getElementById("editAttendanceId").value;
    try {
      const response = await apiRequest(`/api/attendance/${recordId}`, {
        method: "PUT",
        body: {
          status: document.getElementById("editAttendanceStatus").value,
          remarks: document.getElementById("editAttendanceRemarks").value.trim()
        }
      });
      if (editAttendanceModal) editAttendanceModal.hide();
      showAlert(response.message, "success");
      await loadAttendanceSummary();
      await loadAllAttendance();
    } catch (error) {
      showAlert(error.message, "danger");
    }
  });
}

async function loadAttendanceDropdowns() {
  const empRes = await apiRequest("/api/employees");
  const deptRes = await apiRequest("/api/departments");

  const empOptions = empRes.data
    .map(function (emp) {
      return `<option value="${emp._id}">${escapeHtml(emp.employeeCode)} - ${escapeHtml(emp.fullName)}</option>`;
    })
    .join("");

  document.getElementById("filterEmployee").innerHTML =
    '<option value="">All Employees</option>' + empOptions;
  document.getElementById("manualEmployeeId").innerHTML =
    '<option value="">Select Employee</option>' + empOptions;

  const deptOptions = deptRes.data
    .map(function (dept) {
      return `<option value="${escapeHtml(dept.departmentName)}">${escapeHtml(dept.departmentName)}</option>`;
    })
    .join("");
  document.getElementById("filterDepartment").innerHTML =
    '<option value="">All Departments</option>' + deptOptions;
}

async function loadAttendanceSummary() {
  const response = await apiRequest("/api/attendance/summary");
  const s = response.summary;
  document.getElementById("summaryPresent").textContent = s.present;
  document.getElementById("summaryAbsent").textContent = s.absent;
  document.getElementById("summaryLeave").textContent = s.leave;
  document.getElementById("summaryNotMarked").textContent = s.notMarked;
}

async function loadAllAttendance() {
  const params = new URLSearchParams();
  const employeeId = document.getElementById("filterEmployee").value;
  const department = document.getElementById("filterDepartment").value;
  const date = document.getElementById("filterDate").value;
  const status = document.getElementById("filterStatus").value;

  if (employeeId) params.append("employeeId", employeeId);
  if (department) params.append("department", department);
  if (date) params.append("date", date);
  if (status) params.append("status", status);

  const tbody = document.getElementById("attendanceTableBody");
  const response = await apiRequest(`/api/attendance?${params.toString()}`);
  loadedAttendanceRecords = response.data;

  if (response.data.length === 0) {
    tbody.innerHTML =
      '<tr><td colspan="7" class="text-center text-muted py-4">No attendance records match the filters.</td></tr>';
    return;
  }

  tbody.innerHTML = response.data
    .map(function (record) {
      const emp = record.employeeId || {};
      return `
        <tr>
          <td>${escapeHtml(record.attendanceDate)}</td>
          <td><strong>${escapeHtml(emp.employeeCode || "-")}</strong></td>
          <td>${escapeHtml(emp.fullName || "-")}</td>
          <td>${escapeHtml(emp.department || "-")}</td>
          <td>${escapeHtml(record.checkInTime || "-")}</td>
          <td>${getStatusBadge(record.status)}</td>
          <td>
            <button class="btn btn-sm btn-outline-primary"
              onclick="openEditAttendanceModal('${record._id}')">
              Edit
            </button>
          </td>
        </tr>
      `;
    })
    .join("");
}

function openEditAttendanceModal(id) {
  const record = loadedAttendanceRecords.find(function (item) {
    return item._id === id;
  });
  if (!record) return;

  document.getElementById("editAttendanceId").value = record._id;
  document.getElementById("editAttendanceStatus").value = record.status;
  document.getElementById("editAttendanceRemarks").value = record.remarks || "";
  if (editAttendanceModal) editAttendanceModal.show();
}
