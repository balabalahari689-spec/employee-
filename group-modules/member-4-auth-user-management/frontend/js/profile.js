async function initProfilePage() {
  const user = requireAuth(["admin", "employee"]);
  if (!user) return;
  renderSidebar("profile.html");

  try {
    const response = await apiRequest("/api/auth/me");
    const profile = response.data;

    document.getElementById("profileName").value = profile.name || "";
    document.getElementById("profileEmail").value = profile.email || "";
    document.getElementById("profileRole").value = profile.role.toUpperCase();

    const phoneInput = document.getElementById("profilePhone");
    const empSection = document.getElementById("linkedEmployeeInfo");

    if (profile.employee) {
      phoneInput.value = profile.employee.phone || "";
      empSection.style.display = "block";
      document.getElementById("empInfoCode").textContent = profile.employee.employeeCode;
      document.getElementById("empInfoDept").textContent = profile.employee.department;
      document.getElementById("empInfoDesig").textContent = profile.employee.designation;
      document.getElementById("empInfoJoining").textContent = formatDate(
        profile.employee.joiningDate
      );
      document.getElementById("empInfoSalary").textContent = formatSalary(profile.employee.salary);
      document.getElementById("empInfoStatus").innerHTML = getStatusBadge(profile.employee.status);
    } else {
      phoneInput.closest(".mb-3").style.display = "none";
      empSection.style.display = "none";
    }
  } catch (error) {
    showAlert(error.message, "danger");
  }

  document.getElementById("profileForm").addEventListener("submit", async function (event) {
    event.preventDefault();
    clearAlert();

    const payload = {
      name: document.getElementById("profileName").value.trim(),
      phone: document.getElementById("profilePhone").value.trim()
    };

    const currentPassword = document.getElementById("currentPassword").value;
    const newPassword = document.getElementById("newPassword").value;

    try {
      const response = await apiRequest("/api/auth/profile", {
        method: "PUT",
        body: payload
      });

      // Keep local user display name synchronized
      const storedUser = getStoredUser() || {};
      storedUser.name = response.data.name;
      localStorage.setItem("sem_user", JSON.stringify(storedUser));
      renderSidebar("profile.html");

      let message = response.message;
      // Call dedicated change-password endpoint when user provides a new password
      if (newPassword) {
        const pwResponse = await apiRequest("/api/auth/change-password", {
          method: "PUT",
          body: {
            currentPassword: currentPassword,
            newPassword: newPassword
          }
        });
        message = `${response.message} ${pwResponse.message}`;
      }

      document.getElementById("currentPassword").value = "";
      document.getElementById("newPassword").value = "";
      showAlert(message, "success");
    } catch (error) {
      showAlert(error.message, "danger");
    }
  });
}
