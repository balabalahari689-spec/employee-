// Helper to render rating badge
function formatRatingBadge(rating) {
  const num = Number(rating || 0);
  const badgeClass = num >= 4 ? "bg-success" : num >= 3 ? "bg-primary" : "bg-warning text-dark";
  return `<span class="badge ${badgeClass}">${num} / 5</span>`;
}

// ==================== EMPLOYEE: MY PERFORMANCE PAGE ====================
async function initMyPerformancePage() {
  const user = requireAuth(["employee"]);
  if (!user) return;
  renderSidebar("my-performance.html");

  try {
    const response = await apiRequest("/api/performance/my-performance");

    document.getElementById("myAvgRating").textContent = `${response.summary.averageRating} / 5`;
    document.getElementById("myAvgCompletion").textContent =
      `${response.summary.averageCompletion}%`;
    document.getElementById("myTotalReviews").textContent = response.summary.totalReviews;

    const tbody = document.getElementById("myPerformanceTableBody");
    if (response.data.length === 0) {
      tbody.innerHTML =
        '<tr><td colspan="6" class="text-center text-muted py-4">No performance reviews yet.</td></tr>';
      return;
    }

    tbody.innerHTML = response.data
      .map(function (rec) {
        const reviewer = rec.reviewedBy ? rec.reviewedBy.name : "Admin";
        return `
          <tr>
            <td><strong>${escapeHtml(rec.taskName)}</strong><div class="small text-muted">${escapeHtml(rec.taskDescription || "")}</div></td>
            <td>${rec.completionPercentage}%</td>
            <td>${formatRatingBadge(rec.rating)}</td>
            <td>${escapeHtml(rec.feedback || "-")}</td>
            <td>${formatDate(rec.reviewDate)}</td>
            <td>${escapeHtml(reviewer)}</td>
          </tr>
        `;
      })
      .join("");
  } catch (error) {
    showAlert(error.message, "danger");
  }
}

// ==================== ADMIN: PERFORMANCE MANAGEMENT PAGE ====================
async function initAdminPerformancePage() {
  const user = requireAuth(["admin"]);
  if (!user) return;
  renderSidebar("performance.html");

  try {
    const empRes = await apiRequest("/api/employees");
    const options = empRes.data
      .map(function (emp) {
        return `<option value="${emp._id}">${escapeHtml(emp.employeeCode)} - ${escapeHtml(emp.fullName)}</option>`;
      })
      .join("");

    document.getElementById("perfEmployeeId").innerHTML =
      '<option value="">Select Employee</option>' + options;
    document.getElementById("filterPerfEmployee").innerHTML =
      '<option value="">All Employees</option>' + options;

    await loadAllPerformance();
  } catch (error) {
    showAlert(error.message, "danger");
  }

  document.getElementById("performanceForm").addEventListener("submit", handleSavePerformance);
  document.getElementById("cancelEditPerfBtn").addEventListener("click", resetPerformanceForm);

  document.getElementById("perfFilterForm").addEventListener("submit", function (event) {
    event.preventDefault();
    loadAllPerformance();
  });

  document.getElementById("resetPerfFilters").addEventListener("click", function () {
    document.getElementById("searchTask").value = "";
    document.getElementById("filterPerfEmployee").value = "";
    document.getElementById("filterPerfRating").value = "";
    document.getElementById("sortPerfBy").value = "reviewDate";
    loadAllPerformance();
  });
}

async function handleSavePerformance(event) {
  event.preventDefault();
  clearAlert();

  const editingId = document.getElementById("editingPerformanceId").value;
  const payload = {
    employeeId: document.getElementById("perfEmployeeId").value,
    taskName: document.getElementById("taskName").value.trim(),
    taskDescription: document.getElementById("taskDescription").value.trim(),
    completionPercentage: Number(document.getElementById("completionPercentage").value),
    rating: Number(document.getElementById("rating").value),
    feedback: document.getElementById("feedback").value.trim()
  };

  try {
    const url = editingId ? `/api/performance/${editingId}` : "/api/performance";
    const method = editingId ? "PUT" : "POST";
    const response = await apiRequest(url, { method: method, body: payload });

    showAlert(response.message, "success");
    resetPerformanceForm();
    await loadAllPerformance();
  } catch (error) {
    showAlert(error.message, "danger");
  }
}

function resetPerformanceForm() {
  document.getElementById("performanceForm").reset();
  document.getElementById("editingPerformanceId").value = "";
  document.getElementById("perfEmployeeId").disabled = false;
  document.getElementById("perfFormTitle").textContent = "Add Performance Review";
  document.getElementById("savePerfBtn").textContent = "Save Review";
  document.getElementById("cancelEditPerfBtn").style.display = "none";
}

async function editPerformanceRecord(id) {
  try {
    const response = await apiRequest(`/api/performance/${id}`);
    const rec = response.data;

    document.getElementById("editingPerformanceId").value = rec._id;
    document.getElementById("perfEmployeeId").value = rec.employeeId._id;
    document.getElementById("perfEmployeeId").disabled = true;
    document.getElementById("taskName").value = rec.taskName;
    document.getElementById("taskDescription").value = rec.taskDescription || "";
    document.getElementById("completionPercentage").value = rec.completionPercentage;
    document.getElementById("rating").value = rec.rating;
    document.getElementById("feedback").value = rec.feedback || "";

    document.getElementById("perfFormTitle").textContent = "Edit Performance Review";
    document.getElementById("savePerfBtn").textContent = "Update Review";
    document.getElementById("cancelEditPerfBtn").style.display = "inline-block";
    window.scrollTo({ top: 0, behavior: "smooth" });
  } catch (error) {
    showAlert(error.message, "danger");
  }
}

async function deletePerformanceRecord(id) {
  const confirmed = confirm("Are you sure you want to delete this performance review?");
  if (!confirmed) return;

  try {
    const response = await apiRequest(`/api/performance/${id}`, { method: "DELETE" });
    showAlert(response.message, "success");
    await loadAllPerformance();
  } catch (error) {
    showAlert(error.message, "danger");
  }
}

async function loadAllPerformance() {
  const params = new URLSearchParams();
  const search = document.getElementById("searchTask").value.trim();
  const employeeId = document.getElementById("filterPerfEmployee").value;
  const rating = document.getElementById("filterPerfRating").value;
  const sortBy = document.getElementById("sortPerfBy").value;

  if (search) params.append("search", search);
  if (employeeId) params.append("employeeId", employeeId);
  if (rating) params.append("rating", rating);
  if (sortBy) params.append("sortBy", sortBy);

  const response = await apiRequest(`/api/performance?${params.toString()}`);

  document.getElementById("overallAvgRating").textContent = `${response.summary.averageRating} / 5`;
  document.getElementById("overallAvgCompletion").textContent =
    `${response.summary.averageCompletion}%`;
  document.getElementById("overallReviewCount").textContent = response.count;

  const tbody = document.getElementById("performanceTableBody");
  if (response.data.length === 0) {
    tbody.innerHTML =
      '<tr><td colspan="7" class="text-center text-muted py-4">No performance reviews found.</td></tr>';
    return;
  }

  tbody.innerHTML = response.data
    .map(function (rec) {
      const emp = rec.employeeId || {};
      return `
        <tr>
          <td>${escapeHtml(emp.fullName || "-")}<div class="small text-muted">${escapeHtml(emp.department || "")}</div></td>
          <td><strong>${escapeHtml(rec.taskName)}</strong><div class="small text-muted">${escapeHtml(rec.taskDescription || "")}</div></td>
          <td>${rec.completionPercentage}%</td>
          <td>${formatRatingBadge(rec.rating)}</td>
          <td>${escapeHtml(rec.feedback || "-")}</td>
          <td>${formatDate(rec.reviewDate)}</td>
          <td class="text-nowrap">
            <button class="btn btn-sm btn-outline-primary me-1" onclick="editPerformanceRecord('${rec._id}')">Edit</button>
            <button class="btn btn-sm btn-outline-danger" onclick="deletePerformanceRecord('${rec._id}')">Delete</button>
          </td>
        </tr>
      `;
    })
    .join("");
}
