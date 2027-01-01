let loadedEmployees = [];

// Load SQLite departments into a select dropdown
async function populateDepartmentSelect(selectElementId, includeAllOption) {
  const select = document.getElementById(selectElementId);
  if (!select) return [];

  const response = await apiRequest("/api/departments");
  const departments = response.data;

  let html = includeAllOption
    ? '<option value="">All Departments</option>'
    : '<option value="">Select Department</option>';

  for (let i = 0; i < departments.length; i++) {
    const dept = departments[i];
    html += `<option value="${escapeHtml(dept.departmentName)}" data-id="${dept.id}">${escapeHtml(dept.departmentName)}</option>`;
  }

  select.innerHTML = html;
  return departments;
}

// Load SQLite designations into a select dropdown (optionally filtered by departmentId)
async function populateDesignationSelect(selectElementId, departmentId, selectedValue) {
  const select = document.getElementById(selectElementId);
  if (!select) return;

  const query = departmentId ? `?departmentId=${departmentId}` : "";
  const response = await apiRequest(`/api/designations${query}`);
  const designations = response.data;

  let html = '<option value="">Select Designation</option>';
  for (let i = 0; i < designations.length; i++) {
    const des = designations[i];
    const isSelected = selectedValue && selectedValue === des.designationName ? "selected" : "";
    html += `<option value="${escapeHtml(des.designationName)}" ${isSelected}>${escapeHtml(des.designationName)}</option>`;
  }

  select.innerHTML = html;
}

// ==================== EMPLOYEES LIST PAGE ====================
async function initEmployeesPage() {
  const user = requireAuth(["admin"]);
  if (!user) return;
  renderSidebar("employees.html");

  try {
    await populateDepartmentSelect("filterDepartment", true);
    await loadEmployeesList();
  } catch (error) {
    showAlert(error.message, "danger");
  }

  document.getElementById("employeeFilterForm").addEventListener("submit", function (event) {
    event.preventDefault();
    loadEmployeesList();
  });

  document.getElementById("resetEmployeeFilters").addEventListener("click", function () {
    document.getElementById("searchName").value = "";
    document.getElementById("filterDepartment").value = "";
    document.getElementById("filterStatus").value = "";
    document.getElementById("sortBy").value = "joiningDate";
    document.getElementById("sortOrder").value = "desc";
    loadEmployeesList();
  });
}

async function loadEmployeesList() {
  const params = new URLSearchParams();
  const search = document.getElementById("searchName").value.trim();
  const department = document.getElementById("filterDepartment").value;
  const status = document.getElementById("filterStatus").value;
  const sortBy = document.getElementById("sortBy").value;
  const order = document.getElementById("sortOrder").value;

  if (search) params.append("search", search);
  if (department) params.append("department", department);
  if (status) params.append("status", status);
  if (sortBy) params.append("sortBy", sortBy);
  if (order) params.append("order", order);

  const tableBody = document.getElementById("employeesTableBody");
  const countBadge = document.getElementById("employeeCountBadge");

  try {
    const response = await apiRequest(`/api/employees?${params.toString()}`);
    const employees = response.data;
    loadedEmployees = employees;
    countBadge.textContent = `${response.count} employee(s)`;

    if (employees.length === 0) {
      tableBody.innerHTML =
        '<tr><td colspan="8" class="text-center text-muted py-4">No employees found.</td></tr>';
      return;
    }

    tableBody.innerHTML = employees
      .map(function (emp) {
        return `
          <tr>
            <td><strong>${escapeHtml(emp.employeeCode)}</strong></td>
            <td>${escapeHtml(emp.fullName)}</td>
            <td>${escapeHtml(emp.email)}</td>
            <td>${escapeHtml(emp.department)}</td>
            <td>${escapeHtml(emp.designation)}</td>
            <td>${formatDate(emp.joiningDate)}</td>
            <td>${getStatusBadge(emp.status)}</td>
            <td class="text-nowrap">
              <a href="employee-details.html?id=${emp._id}" class="btn btn-sm btn-outline-primary me-1">View / Edit</a>
              ${
                emp.status === "Active"
                  ? `<button class="btn btn-sm btn-outline-warning me-1" onclick="deactivateEmployee('${emp._id}')">Deactivate</button>`
                  : ""
              }
              <button class="btn btn-sm btn-outline-danger" onclick="deleteEmployeeRecord('${emp._id}')">Delete</button>
            </td>
          </tr>
        `;
      })
      .join("");
  } catch (error) {
    showAlert(error.message, "danger");
  }
}

async function deactivateEmployee(id) {
  const emp = loadedEmployees.find(function (item) {
    return item._id === id;
  });
  const label = emp ? emp.fullName : "this employee";
  const confirmed = confirm(`Are you sure you want to deactivate ${label}?`);
  if (!confirmed) return;

  try {
    const response = await apiRequest(`/api/employees/${id}?mode=deactivate`, {
      method: "DELETE"
    });
    showAlert(response.message, "success");
    await loadEmployeesList();
  } catch (error) {
    showAlert(error.message, "danger");
  }
}

async function deleteEmployeeRecord(id) {
  const emp = loadedEmployees.find(function (item) {
    return item._id === id;
  });
  const label = emp ? emp.fullName : "this employee";
  const confirmed = confirm(
    `Permanently delete ${label} and all their attendance, performance, and login records?`
  );
  if (!confirmed) return;

  try {
    const response = await apiRequest(`/api/employees/${id}`, {
      method: "DELETE"
    });
    showAlert(response.message, "success");
    await loadEmployeesList();
  } catch (error) {
    showAlert(error.message, "danger");
  }
}

// ==================== ADD EMPLOYEE PAGE ====================
async function initAddEmployeePage() {
  const user = requireAuth(["admin"]);
  if (!user) return;
  renderSidebar("add-employee.html");

  const departmentSelect = document.getElementById("department");
  const createLoginCheckbox = document.getElementById("createLogin");
  const loginPasswordGroup = document.getElementById("loginPasswordGroup");

  try {
    await populateDepartmentSelect("department", false);
    await populateDesignationSelect("designation", null, null);
  } catch (error) {
    showAlert(error.message, "danger");
  }

  departmentSelect.addEventListener("change", function () {
    const selectedOption = departmentSelect.options[departmentSelect.selectedIndex];
    const deptId = selectedOption ? selectedOption.getAttribute("data-id") : null;
    populateDesignationSelect("designation", deptId, null).catch(function (err) {
      showAlert(err.message, "danger");
    });
  });

  createLoginCheckbox.addEventListener("change", function () {
    loginPasswordGroup.style.display = createLoginCheckbox.checked ? "block" : "none";
  });

  document.getElementById("addEmployeeForm").addEventListener("submit", async function (event) {
    event.preventDefault();
    clearAlert();

    const payload = {
      employeeCode: document.getElementById("employeeCode").value.trim(),
      fullName: document.getElementById("fullName").value.trim(),
      email: document.getElementById("email").value.trim(),
      phone: document.getElementById("phone").value.trim(),
      department: document.getElementById("department").value,
      designation: document.getElementById("designation").value,
      joiningDate: document.getElementById("joiningDate").value,
      salary: document.getElementById("salary").value,
      status: document.getElementById("status").value,
      createLogin: createLoginCheckbox.checked,
      password: document.getElementById("loginPassword").value
    };

    try {
      const response = await apiRequest("/api/employees", {
        method: "POST",
        body: payload
      });
      showAlert(response.message, "success");
      document.getElementById("addEmployeeForm").reset();
      loginPasswordGroup.style.display = "none";
    } catch (error) {
      showAlert(error.message, "danger");
    }
  });
}

// ==================== EMPLOYEE DETAILS / EDIT PAGE ====================
async function initEmployeeDetailsPage() {
  const user = requireAuth(["admin"]);
  if (!user) return;
  renderSidebar("employees.html");

  const employeeId = getQueryParam("id");
  if (!employeeId) {
    showAlert("No employee ID provided.", "warning");
    return;
  }

  try {
    const departments = await populateDepartmentSelect("department", false);
    const response = await apiRequest(`/api/employees/${employeeId}`);
    const emp = response.data;

    document.getElementById("detailTitle").textContent = `${emp.fullName} (${emp.employeeCode})`;
    document.getElementById("detailStatusBadge").innerHTML = getStatusBadge(emp.status);
    document.getElementById("employeeCode").value = emp.employeeCode;
    document.getElementById("fullName").value = emp.fullName;
    document.getElementById("email").value = emp.email;
    document.getElementById("phone").value = emp.phone;
    document.getElementById("department").value = emp.department;
    document.getElementById("joiningDate").value = formatDate(emp.joiningDate);
    document.getElementById("salary").value = emp.salary;
    document.getElementById("status").value = emp.status;

    const matchingDept = departments.find(function (d) {
      return d.departmentName === emp.department;
    });
    await populateDesignationSelect(
      "designation",
      matchingDept ? matchingDept.id : null,
      emp.designation
    );

    const deptSelect = document.getElementById("department");
    deptSelect.addEventListener("change", function () {
      const opt = deptSelect.options[deptSelect.selectedIndex];
      const deptId = opt ? opt.getAttribute("data-id") : null;
      populateDesignationSelect("designation", deptId, null);
    });
  } catch (error) {
    showAlert(error.message, "danger");
  }

  document.getElementById("editEmployeeForm").addEventListener("submit", async function (event) {
    event.preventDefault();
    clearAlert();

    const payload = {
      employeeCode: document.getElementById("employeeCode").value.trim(),
      fullName: document.getElementById("fullName").value.trim(),
      email: document.getElementById("email").value.trim(),
      phone: document.getElementById("phone").value.trim(),
      department: document.getElementById("department").value,
      designation: document.getElementById("designation").value,
      joiningDate: document.getElementById("joiningDate").value,
      salary: document.getElementById("salary").value,
      status: document.getElementById("status").value
    };

    try {
      const response = await apiRequest(`/api/employees/${employeeId}`, {
        method: "PUT",
        body: payload
      });
      document.getElementById("detailTitle").textContent =
        `${response.data.fullName} (${response.data.employeeCode})`;
      document.getElementById("detailStatusBadge").innerHTML = getStatusBadge(response.data.status);
      showAlert(response.message, "success");
    } catch (error) {
      showAlert(error.message, "danger");
    }
  });
}
