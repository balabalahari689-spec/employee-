let loadedDepartments = [];
let loadedDesignations = [];

async function initDepartmentsPage() {
  const user = requireAuth(["admin"]);
  if (!user) return;
  renderSidebar("departments.html");

  await loadDepartmentsAndDesignations();

  document.getElementById("departmentForm").addEventListener("submit", handleSaveDepartment);
  document.getElementById("cancelDeptEditBtn").addEventListener("click", resetDepartmentForm);

  const desigForm = document.getElementById("designationForm");
  if (desigForm) {
    desigForm.addEventListener("submit", handleSaveDesignation);
  }
  const cancelDesigBtn = document.getElementById("cancelDesigEditBtn");
  if (cancelDesigBtn) {
    cancelDesigBtn.addEventListener("click", resetDesignationForm);
  }
}

async function initDesignationsOnlyPage() {
  const user = requireAuth(["admin"]);
  if (!user) return;
  renderSidebar("designations.html");

  await loadDepartmentsAndDesignations();

  document.getElementById("designationForm").addEventListener("submit", handleSaveDesignation);
  document.getElementById("cancelDesigEditBtn").addEventListener("click", resetDesignationForm);
}

async function loadDepartmentsAndDesignations() {
  try {
    const deptRes = await apiRequest("/api/departments");
    const desRes = await apiRequest("/api/designations");

    loadedDepartments = deptRes.data;
    loadedDesignations = desRes.data;

    const deptBody = document.getElementById("departmentsTableBody");
    const desDeptSelect = document.getElementById("designationDepartmentId");

    if (deptBody) {
      if (deptRes.data.length === 0) {
        deptBody.innerHTML =
          '<tr><td colspan="4" class="text-center text-muted py-3">No departments found.</td></tr>';
      } else {
        deptBody.innerHTML = deptRes.data
          .map(function (dept) {
            return `
              <tr>
                <td><strong>${escapeHtml(dept.departmentName)}</strong></td>
                <td>${escapeHtml(dept.description || "-")}</td>
                <td><span class="badge bg-info text-dark">${dept.designationCount}</span></td>
                <td class="text-nowrap">
                  <button class="btn btn-sm btn-outline-primary me-1"
                    onclick="startEditDepartmentById(${dept.id})">
                    Edit
                  </button>
                  <button class="btn btn-sm btn-outline-danger"
                    onclick="deleteDepartmentById(${dept.id})">
                    Delete
                  </button>
                </td>
              </tr>
            `;
          })
          .join("");
      }
    }

    if (desDeptSelect) {
      if (deptRes.data.length === 0) {
        desDeptSelect.innerHTML = '<option value="">Add a department first</option>';
      } else {
        desDeptSelect.innerHTML =
          '<option value="">Select Department</option>' +
          deptRes.data
            .map(function (dept) {
              return `<option value="${dept.id}">${escapeHtml(dept.departmentName)}</option>`;
            })
            .join("");
      }
    }

    const desBody = document.getElementById("designationsTableBody");
    if (desBody) {
      if (desRes.data.length === 0) {
        desBody.innerHTML =
          '<tr><td colspan="3" class="text-center text-muted py-3">No designations found.</td></tr>';
      } else {
        desBody.innerHTML = desRes.data
          .map(function (des) {
            return `
              <tr>
                <td><strong>${escapeHtml(des.designationName)}</strong></td>
                <td>${escapeHtml(des.departmentName)}</td>
                <td class="text-nowrap">
                  <button class="btn btn-sm btn-outline-primary me-1"
                    onclick="startEditDesignationById(${des.id})">
                    Edit
                  </button>
                  <button class="btn btn-sm btn-outline-danger"
                    onclick="deleteDesignationById(${des.id})">
                    Delete
                  </button>
                </td>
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

async function handleSaveDepartment(event) {
  event.preventDefault();
  clearAlert();

  const editingId = document.getElementById("editingDepartmentId").value;
  const payload = {
    departmentName: document.getElementById("departmentName").value.trim(),
    description: document.getElementById("departmentDescription").value.trim()
  };

  try {
    const url = editingId ? `/api/departments/${editingId}` : "/api/departments";
    const method = editingId ? "PUT" : "POST";
    const response = await apiRequest(url, { method: method, body: payload });

    showAlert(response.message, "success");
    resetDepartmentForm();
    await loadDepartmentsAndDesignations();
  } catch (error) {
    showAlert(error.message, "danger");
  }
}

function startEditDepartmentById(id) {
  const dept = loadedDepartments.find(function (item) {
    return item.id === id;
  });
  if (!dept) return;

  document.getElementById("editingDepartmentId").value = dept.id;
  document.getElementById("departmentName").value = dept.departmentName;
  document.getElementById("departmentDescription").value = dept.description || "";
  document.getElementById("saveDeptBtn").textContent = "Update Department";
  document.getElementById("cancelDeptEditBtn").style.display = "inline-block";
}

function resetDepartmentForm() {
  document.getElementById("departmentForm").reset();
  document.getElementById("editingDepartmentId").value = "";
  document.getElementById("saveDeptBtn").textContent = "Add Department";
  document.getElementById("cancelDeptEditBtn").style.display = "none";
}

async function deleteDepartmentById(id) {
  const dept = loadedDepartments.find(function (item) {
    return item.id === id;
  });
  const label = dept ? dept.departmentName : "this department";
  const confirmed = confirm(`Delete department "${label}"?`);
  if (!confirmed) return;

  try {
    const response = await apiRequest(`/api/departments/${id}`, { method: "DELETE" });
    showAlert(response.message, "success");
    await loadDepartmentsAndDesignations();
  } catch (error) {
    showAlert(error.message, "danger");
  }
}

async function handleSaveDesignation(event) {
  event.preventDefault();
  clearAlert();

  const editingIdEl = document.getElementById("editingDesignationId");
  const editingId = editingIdEl ? editingIdEl.value : "";

  const payload = {
    designationName: document.getElementById("designationName").value.trim(),
    departmentId: document.getElementById("designationDepartmentId").value
  };

  try {
    const url = editingId ? `/api/designations/${editingId}` : "/api/designations";
    const method = editingId ? "PUT" : "POST";
    const response = await apiRequest(url, { method: method, body: payload });
    showAlert(response.message, "success");
    resetDesignationForm();
    await loadDepartmentsAndDesignations();
  } catch (error) {
    showAlert(error.message, "danger");
  }
}

function startEditDesignationById(id) {
  const des = loadedDesignations.find(function (item) {
    return item.id === id;
  });
  if (!des) return;

  const editingIdEl = document.getElementById("editingDesignationId");
  if (!editingIdEl) {
    window.location.href = "designations.html";
    return;
  }

  editingIdEl.value = des.id;
  document.getElementById("designationName").value = des.designationName;
  document.getElementById("designationDepartmentId").value = des.departmentId;

  const titleEl = document.getElementById("desigFormTitle");
  const saveBtn = document.getElementById("saveDesigBtn");
  const cancelBtn = document.getElementById("cancelDesigEditBtn");
  if (titleEl) titleEl.textContent = "Edit Designation";
  if (saveBtn) saveBtn.textContent = "Update";
  if (cancelBtn) cancelBtn.style.display = "inline-block";
}

function resetDesignationForm() {
  const form = document.getElementById("designationForm");
  if (form) form.reset();

  const editingIdEl = document.getElementById("editingDesignationId");
  if (editingIdEl) editingIdEl.value = "";

  const titleEl = document.getElementById("desigFormTitle");
  const saveBtn = document.getElementById("saveDesigBtn");
  const cancelBtn = document.getElementById("cancelDesigEditBtn");
  if (titleEl) titleEl.textContent = "Add Designation";
  if (saveBtn) saveBtn.textContent = "Add";
  if (cancelBtn) cancelBtn.style.display = "none";
}

async function deleteDesignationById(id) {
  const des = loadedDesignations.find(function (item) {
    return item.id === id;
  });
  const label = des ? des.designationName : "this designation";
  const confirmed = confirm(`Delete designation "${label}"?`);
  if (!confirmed) return;

  try {
    const response = await apiRequest(`/api/designations/${id}`, { method: "DELETE" });
    showAlert(response.message, "success");
    await loadDepartmentsAndDesignations();
  } catch (error) {
    showAlert(error.message, "danger");
  }
}
