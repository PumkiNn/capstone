document.addEventListener("DOMContentLoaded", async () => {
  const usersBody = TraitTracker.qs("#adminUserRows");
  const activityBody = TraitTracker.qs("#adminActivityRows");
  const roleForm = TraitTracker.qs("#roleForm");

  const requireAdmin = async (response) => {
    if (response.status === 401 || response.status === 403) {
      TraitTracker.showToast("Admin access requires an admin account.", "warning");
      setTimeout(() => window.location.href = "login.html?required=1", 700);
      return false;
    }
    return true;
  };

  const loadAnalytics = async () => {
    const response = await fetch(TraitTracker.apiUrl("/api/admin/analytics"), { credentials: "include" });
    if (!await requireAdmin(response)) return;
    const payload = await response.json();
    if (!response.ok) throw new Error(payload.message || "Unable to load analytics.");
    const averages = Object.fromEntries(Object.entries(payload.chart_data_averages).map(([trait, value]) => [trait, Math.round(Number(value) * 100)]));
    TraitTracker.qs("#adminAssessmentCount").textContent = payload.total_respondents;
    TraitTracker.buildBar(TraitTracker.qs("#adminTraitChart"), averages, "Platform average");
    TraitTracker.buildLine(TraitTracker.qs("#adminTrendChart"));
  };

  const loadUsers = async () => {
    const response = await fetch(TraitTracker.apiUrl("/api/admin/users"), { credentials: "include" });
    if (!await requireAdmin(response)) return;
    const payload = await response.json();
    if (!response.ok) throw new Error(payload.message || "Unable to load users.");
    TraitTracker.qs("#adminUserCount").textContent = payload.users.length;
    usersBody.innerHTML = payload.users.map((user) => `
      <tr>
        <td>${TraitTracker.sanitize(user.email)}</td>
        <td>${TraitTracker.sanitize(user.role)}</td>
        <td><span class="badge text-bg-success">${TraitTracker.sanitize(user.status)}</span></td>
        <td><button class="btn btn-sm btn-outline-primary" type="button" data-fill-role="${TraitTracker.sanitize(user.email)}" data-current-role="${TraitTracker.sanitize(user.role)}">Review</button></td>
      </tr>`).join("") || '<tr><td colspan="4" class="text-muted">No registered users yet.</td></tr>';
    TraitTracker.qsa("[data-fill-role]").forEach((button) => {
      button.addEventListener("click", () => {
        TraitTracker.qs("#roleEmail").value = button.dataset.fillRole;
        TraitTracker.qs("#roleSelect").value = button.dataset.currentRole;
      });
    });
  };

  const loadLogs = async () => {
    const response = await fetch(TraitTracker.apiUrl("/api/admin/activity-logs"), { credentials: "include" });
    if (!await requireAdmin(response)) return;
    const payload = await response.json();
    if (!response.ok) throw new Error(payload.message || "Unable to load activity logs.");
    activityBody.innerHTML = payload.logs.slice(0, 8).map((log) => `
      <tr>
        <td>${new Date(log.created_at).toLocaleString()}</td>
        <td>${TraitTracker.sanitize(log.event_type)}</td>
        <td>${TraitTracker.sanitize(log.user_id || "System")}</td>
      </tr>`).join("") || '<tr><td colspan="3" class="text-muted">No activity recorded yet.</td></tr>';
  };

  roleForm?.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!TraitTracker.validateForm(roleForm)) return;
    try {
      const response = await TraitTracker.secureFetch("/api/admin/users/role", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: TraitTracker.qs("#roleEmail").value.trim().toLowerCase(),
          role: TraitTracker.qs("#roleSelect").value
        })
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.message || "Role could not be updated.");
      TraitTracker.showToast(payload.message, "success");
      await Promise.all([loadUsers(), loadLogs()]);
    } catch (error) {
      TraitTracker.showToast(error.message === "Failed to fetch" ? "The server could not be reached." : error.message, "danger");
    }
  });

  try {
    await Promise.all([loadAnalytics(), loadUsers(), loadLogs()]);
  } catch (error) {
    TraitTracker.showToast(error.message === "Failed to fetch" ? "The server could not be reached." : error.message, "danger");
  }
});
