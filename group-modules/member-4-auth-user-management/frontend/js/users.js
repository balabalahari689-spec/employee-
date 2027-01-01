let loadedUsers = [];
let editUserModal = null;

async function initUsersPage() {
  const user = requireAuth(["admin"]);
  if (!user) return;
  renderSidebar("users.html");

  const modalEl = document.getElementById("editUserModal");
  if (modalEl && typeof bootstrap !== "undefined") {
    editUserModal = new bootstrap.Modal(modalEl);
  }

  try {
    await loadEmployeesForUserLinking();
    await loadUsersList();
  } catch (error) {
    showAlert(error.message, "danger");
  }

  document.getElementById("createUserForm").addEventListener("submit", handleCreateUser);
  document.getElementById("editUserForm").addEventListener("submit", handleUpdateUser);
}

async function loadEmployeesForUserLinking() {
  const response = await apiRequest("/api/employees");
  const optionsHtml =
    '<option value="">None (Unlinked / Admin)</option>' +
    response.data
      .map(function (emp) {
        return `<option value="${emp._id}">${escapeHtml(emp.employeeCode)} - ${escapeHtml(emp.fullName)}</option>`;
      })
      .join("");

  document.getElementById("userEmployeeId").innerHTML = optionsHtml;
  document.getElementById("editUserEmployeeId").innerHTML = optionsHtml;
}

async function loadUsersList() {
  const response = await apiRequest("/api/users");
  loadedUsers = response.data;
  document.getElementById("userCountBadge").textContent = `${response.count} user(s)`;

  const tbody = document.getElementById("usersTableBody");
  if (response.data.length === 0) {
    tbody.innerHTML =
      '<tr><td colspan="6" class="text-center text-muted py-4">No user accounts found.</td></tr>';
    return;
  }

  tbody.innerHTML = response.data
    .map(function (u) {
      const empInfo = u.employeeId
        ? `${escapeHtml(u.employeeId.employeeCode)} - ${escapeHtml(u.employeeId.fullName)}`
        : '<span class="text-muted">Not linked</span>';
      const roleBadge =
        u.role === "admin"
          ? '<span class="badge bg-primary">Admin</span>'
          : '<span class="badge bg-info text-dark">Employee</span>';
      const activeBadge = u.isActive
        ? '<span class="badge bg-success">Active</span>'
        : '<span class="badge bg-danger">Inactive</span>';

      return `
        <tr>
          <td><strong>${escapeHtml(u.name)}</strong></td>
          <td>${escapeHtml(u.email)}</td>
          <td>${roleBadge}</td>
          <td>${empInfo}</td>
          <td>${activeBadge}</td>
          <td class="text-nowrap">
            <button class="btn btn-sm btn-outline-primary me-1" onclick="openEditUserModal('${u._id}')">Edit / Reset PW</button>
            <button class="btn btn-sm btn-outline-danger" onclick="deleteUserAccount('${u._id}')">Delete</button>
          </td>
        </tr>
      `;
    })
    .join("");
}

async function handleCreateUser(event) {
  event.preventDefault();
  clearAlert();

  const payload = {
    name: document.getElementById("userName").value.trim(),
    email: document.getElementById("userEmail").value.trim(),
    password: document.getElementById("userPassword").value,
    role: document.getElementById("userRole").value,
    employeeId: document.getElementById("userEmployeeId").value || null,
    isActive: true
  };

  try {
    const response = await apiRequest("/api/users", {
      method: "POST",
      body: payload
    });
    showAlert(response.message, "success");
    document.getElementById("createUserForm").reset();
    await loadUsersList();
  } catch (error) {
    showAlert(error.message, "danger");
  }
}

function openEditUserModal(id) {
  const user = loadedUsers.find(function (u) {
    return u._id === id;
  });
  if (!user) return;

  document.getElementById("editUserId").value = user._id;
  document.getElementById("editUserName").value = user.name || "";
  document.getElementById("editUserRole").value = user.role;
  document.getElementById("editUserStatus").value = user.isActive ? "true" : "false";
  document.getElementById("editUserEmployeeId").value = user.employeeId
    ? user.employeeId._id
    : "";
  document.getElementById("editUserNewPassword").value = "";

  if (editUserModal) editUserModal.show();
}

async function handleUpdateUser(event) {
  event.preventDefault();
  clearAlert();

  const id = document.getElementById("editUserId").value;
  const payload = {
    name: document.getElementById("editUserName").value.trim(),
    role: document.getElementById("editUserRole").value,
    isActive: document.getElementById("editUserStatus").value === "true",
    employeeId: document.getElementById("editUserEmployeeId").value || null
  };

  const newPassword = document.getElementById("editUserNewPassword").value;
  if (newPassword) {
    payload.newPassword = newPassword;
  }

  try {
    const response = await apiRequest(`/api/users/${id}`, {
      method: "PUT",
      body: payload
    });
    if (editUserModal) editUserModal.hide();
    showAlert(response.message, "success");
    await loadUsersList();
  } catch (error) {
    showAlert(error.message, "danger");
  }
}

async function deleteUserAccount(id) {
  const user = loadedUsers.find(function (u) {
    return u._id === id;
  });
  const label = user ? user.email : "this user";
  const confirmed = confirm(`Delete login account "${label}"?`);
  if (!confirmed) return;

  try {
    const response = await apiRequest(`/api/users/${id}`, { method: "DELETE" });
    showAlert(response.message, "success");
    await loadUsersList();
  } catch (error) {
    showAlert(error.message, "danger");
  }
}
