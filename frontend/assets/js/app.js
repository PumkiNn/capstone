const TraitTracker = (() => {
  if (window.location.protocol === "file:") {
    window.location.replace(`http://127.0.0.1:5000/${window.location.pathname.split("/").pop()}${window.location.search}`);
  }

  const traits = ["openness", "conscientiousness", "extraversion", "agreeableness", "neuroticism"];
  const traitLabels = {
    openness: "Openness",
    conscientiousness: "Conscientiousness",
    extraversion: "Extraversion",
    agreeableness: "Agreeableness",
    neuroticism: "Neuroticism"
  };
  const icons = {
    openness: "bi-stars",
    conscientiousness: "bi-diagram-3",
    extraversion: "bi-lightning-charge",
    agreeableness: "bi-heart",
    neuroticism: "bi-shield-check"
  };
  const baselineScores = {
    openness: 82,
    conscientiousness: 74,
    extraversion: 67,
    agreeableness: 79,
    neuroticism: 38
  };
  const candidates = [
    { name: "Aarav Sharma", role: "Product Analyst", match: 94, dominant: "conscientiousness", scores: { openness: 78, conscientiousness: 91, extraversion: 64, agreeableness: 72, neuroticism: 32 } },
    { name: "Maya Chen", role: "UX Researcher", match: 90, dominant: "openness", scores: { openness: 93, conscientiousness: 70, extraversion: 76, agreeableness: 83, neuroticism: 35 } },
    { name: "Jordan Lee", role: "Customer Success", match: 88, dominant: "agreeableness", scores: { openness: 70, conscientiousness: 69, extraversion: 86, agreeableness: 92, neuroticism: 41 } },
    { name: "Sofia Patel", role: "Data Engineer", match: 84, dominant: "conscientiousness", scores: { openness: 65, conscientiousness: 89, extraversion: 48, agreeableness: 67, neuroticism: 29 } },
    { name: "Nolan Rivera", role: "Community Lead", match: 82, dominant: "extraversion", scores: { openness: 74, conscientiousness: 66, extraversion: 94, agreeableness: 80, neuroticism: 44 } }
  ];

  const sanitize = (value) => String(value ?? "").replace(/[<>"'`]/g, "");
  const qs = (selector, root = document) => root.querySelector(selector);
  const qsa = (selector, root = document) => [...root.querySelectorAll(selector)];
  let csrfToken = "";

  function apiUrl(path) {
    if (/^https?:\/\//.test(path)) return path;
    const localHosts = ["127.0.0.1", "localhost", ""];
    const isLocal = localHosts.includes(window.location.hostname);
    const isFlask = window.location.port === "5000";
    // Reuse the page's own hostname so the API call stays same-site. Hardcoding
    // 127.0.0.1 here makes a page served from localhost cross-site, and the Lax
    // session cookie holding the CSRF token would then not be sent.
    if (isLocal && !isFlask) return `http://${window.location.hostname || "127.0.0.1"}:5000${path}`;
    return path;
  }

  async function getCsrfToken(force = false) {
    if (csrfToken && !force) return csrfToken;
    if (force) csrfToken = "";
    const response = await fetch(apiUrl("/api/security/csrf-token"), {
      credentials: "include",
      cache: "no-store",
      headers: { "Cache-Control": "no-store" }
    });
    if (!response.ok) throw new Error("Security token could not be created. Please make sure the backend server is running.");
    const payload = await response.json();
    csrfToken = payload.csrf_token || "";
    return csrfToken;
  }

  function isCsrfFailure(response, payload) {
    return response.status === 403 && /security token|csrf/i.test(payload?.message || "");
  }

  async function secureFetch(url, options = {}) {
    const method = (options.method || "GET").toUpperCase();
    const headers = { ...(options.headers || {}) };
    if (!["GET", "HEAD", "OPTIONS"].includes(method)) {
      headers["X-CSRF-Token"] = await getCsrfToken();
    }
    const target = apiUrl(url);
    const response = await fetch(target, { ...options, headers, credentials: "include" });
    if (response.status === 403 && !["GET", "HEAD", "OPTIONS"].includes(method)) {
      let payload = {};
      try {
        payload = await response.clone().json();
      } catch {
        payload = {};
      }
      if (!isCsrfFailure(response, payload)) return response;
      csrfToken = payload.csrf_token || "";
      headers["X-CSRF-Token"] = csrfToken || await getCsrfToken(true);
      return fetch(target, { ...options, headers, credentials: "include" });
    }
    return response;
  }

  function getStoredUser() {
    const fallback = { id: "user", name: "Elena Rivera", email: "candidate@traittracker.edu", role: "Candidate", scores: baselineScores };
    try {
      return { ...fallback, ...JSON.parse(localStorage.getItem("ttUser") || "{}") };
    } catch {
      return fallback;
    }
  }

  function saveUser(patch) {
    const user = { ...getStoredUser(), ...patch };
    localStorage.setItem("ttUser", JSON.stringify(user));
    return user;
  }

  function isAuthenticated() {
    return localStorage.getItem("ttAuthenticated") === "true" || sessionStorage.getItem("ttAuthenticated") === "true";
  }

  function setAuthenticated(authenticated, persistent = false) {
    localStorage.removeItem("ttAuthenticated");
    sessionStorage.removeItem("ttAuthenticated");
    if (!authenticated) return;
    (persistent ? localStorage : sessionStorage).setItem("ttAuthenticated", "true");
  }

  function scoreBand(score) {
    if (score >= 70) return "High";
    if (score >= 40) return "Moderate";
    return "Low";
  }

  function getAssessmentHistory() {
    try {
      return JSON.parse(localStorage.getItem("ttAssessmentHistory") || "[]");
    } catch {
      return [];
    }
  }

  function dominantTrait(scores = baselineScores) {
    return traits.reduce((winner, trait) => scores[trait] > scores[winner] ? trait : winner, traits[0]);
  }

  function applyTheme(scores = getStoredUser().scores || baselineScores) {
    const dominant = dominantTrait(scores);
    document.documentElement.dataset.theme = dominant;
    qsa("[data-dominant-trait]").forEach((node) => {
      node.textContent = traitLabels[dominant];
    });
    return dominant;
  }

  function renderNav() {
    const user = getStoredUser();
    const role = user.role || "Candidate";
    const authenticated = isAuthenticated();
    qsa("[data-role-visible]").forEach((node) => {
      const allowed = node.dataset.roleVisible.split(",").map((item) => item.trim());
      node.classList.toggle("d-none", !allowed.includes(role));
    });
    qsa("[data-user-name]").forEach((node) => {
      node.textContent = user.name || user.email;
    });
    qsa("a[href='login.html'], a[href='register.html']").forEach((link) => link.classList.toggle("d-none", authenticated));
    const navContainer = qs(".navbar .container");
    if (!authenticated || !navContainer || qs(".nav-account", navContainer)) return;
    const account = document.createElement("div");
    account.className = "dropdown nav-account";
    account.innerHTML = `
      <button class="btn nav-account-button dropdown-toggle" type="button" data-bs-toggle="dropdown" aria-expanded="false" aria-label="Open account menu for ${sanitize(user.name || user.email)}">
        <span class="nav-account-avatar" aria-hidden="true">${sanitize((user.name || user.email || "U").charAt(0).toUpperCase())}</span>
        <span class="nav-account-name">${sanitize(user.name || user.email)}</span>
      </button>
      <ul class="dropdown-menu dropdown-menu-end">
        <li><a class="dropdown-item" href="candidate-dashboard.html#profile-settings"><i class="bi bi-person-gear me-2" aria-hidden="true"></i>Profile settings</a></li>
        <li><hr class="dropdown-divider"></li>
        <li><button class="dropdown-item" type="button" data-logout><i class="bi bi-box-arrow-right me-2" aria-hidden="true"></i>Log out</button></li>
      </ul>`;
    navContainer.appendChild(account);
    qs("[data-logout]", account)?.addEventListener("click", async () => {
      try {
        await secureFetch("/api/auth/logout", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ confirm: true }) });
      } catch {}
      setAuthenticated(false);
      localStorage.removeItem("ttUser");
      localStorage.removeItem("ttConsent");
      sessionStorage.removeItem("ttUser");
      window.location.href = "login.html";
    });
  }

  function initLoading() {
    const loader = qs("#loadingScreen");
    if (!loader) return;
    window.addEventListener("load", () => {
      setTimeout(() => loader.classList.add("hidden"), 250);
    });
  }

  function initTooltips() {
    if (!window.bootstrap) return;
    qsa("[data-bs-toggle='tooltip']").forEach((node) => new bootstrap.Tooltip(node));
  }

  function showToast(message) {
    let host = qs("#toastHost");
    if (!host) {
      host = document.createElement("div");
      host.id = "toastHost";
      host.className = "visually-hidden";
      host.setAttribute("aria-live", "polite");
      host.setAttribute("aria-atomic", "true");
      document.body.appendChild(host);
    }
    host.textContent = sanitize(message);
  }

  function initSessionWarning() {
    const modalEl = qs("#sessionTimeoutModal");
    if (!modalEl || !window.bootstrap) return;
    const modal = new bootstrap.Modal(modalEl);
    let warningTimer;
    let logoutTimer;
    const reset = () => {
      clearTimeout(warningTimer);
      clearTimeout(logoutTimer);
      warningTimer = setTimeout(() => modal.show(), 12 * 60 * 1000);
      logoutTimer = setTimeout(() => {
        setAuthenticated(false);
        window.location.href = "login.html?expired=1";
      }, 15 * 60 * 1000);
    };
    ["click", "keydown", "mousemove", "touchstart"].forEach((eventName) => window.addEventListener(eventName, reset, { passive: true }));
    qs("[data-extend-session]")?.addEventListener("click", () => {
      modal.hide();
      reset();
      showToast("Session extended securely.", "success");
    });
    reset();
  }

  function validateForm(form) {
    let valid = true;
    qsa("input, select, textarea", form).forEach((field) => {
      if (field.type === "hidden" || field.disabled) return;
      if (field.required && !field.value.trim()) valid = false;
      if (field.type === "email" && field.value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(field.value)) valid = false;
      if (/[<>"'`]/.test(field.value)) {
        field.setCustomValidity("Please remove unsupported characters.");
        valid = false;
      } else {
        field.setCustomValidity("");
      }
    });
    form.classList.add("was-validated");
    return form.checkValidity() && valid;
  }

  function initPasswordToggles() {
    qsa("[data-toggle-password]").forEach((button) => {
      button.addEventListener("click", () => {
        const target = qs(button.dataset.togglePassword);
        if (!target) return;
        target.type = target.type === "password" ? "text" : "password";
        button.innerHTML = target.type === "password" ? '<i class="bi bi-eye"></i>' : '<i class="bi bi-eye-slash"></i>';
      });
    });
  }

  function passwordStrength(password) {
    let score = 0;
    if (password.length >= 8) score += 20;
    if (/[A-Z]/.test(password)) score += 20;
    if (/[a-z]/.test(password)) score += 20;
    if (/[0-9]/.test(password)) score += 20;
    if (/[^A-Za-z0-9]/.test(password)) score += 20;
    return score;
  }

  function initPasswordMeters() {
    qsa("[data-password-meter]").forEach((input) => {
      const meter = qs(input.dataset.passwordMeter);
      const output = qs(input.dataset.passwordText);
      input.addEventListener("input", () => {
        const score = passwordStrength(input.value);
        const bar = meter?.querySelector("span");
        if (bar) {
          bar.style.width = `${score}%`;
          bar.style.background = score < 50 ? "var(--tt-danger)" : score < 75 ? "var(--tt-warning)" : "var(--tt-success)";
        }
        if (output) output.textContent = score < 50 ? "Weak" : score < 100 ? "Almost there" : "Strong";
      });
    });
  }

  function hasConsent() {
    const user = getStoredUser();
    const subject = isAuthenticated() ? String(user.id || user.email) : "guest";
    try {
      const record = JSON.parse(localStorage.getItem("ttConsent") || "null");
      return record?.accepted === true && record.version === "2026-06-21" && record.subject === subject;
    } catch {
      return false;
    }
  }

  function recordConsent() {
    const user = getStoredUser();
    const subject = isAuthenticated() ? String(user.id || user.email) : "guest";
    localStorage.setItem("ttConsent", JSON.stringify({
      accepted: true,
      subject,
      version: "2026-06-21",
      acceptedAt: new Date().toISOString()
    }));
  }

  function initConsentRequiredLinks() {
    qsa("a[href='assessment.html']").forEach((link) => {
      link.addEventListener("click", (event) => {
        if (!isAuthenticated()) {
          event.preventDefault();
          sessionStorage.setItem("ttPostLoginRedirect", "consent.html");
          showToast("Please log in before beginning the assessment.", "warning");
          setTimeout(() => {
            window.location.href = "login.html?required=1";
          }, 650);
          return;
        }
        if (hasConsent()) return;
        event.preventDefault();
        sessionStorage.setItem("ttConsentRedirect", "assessment.html");
        showToast("Please review and accept consent before starting the test.", "warning");
        setTimeout(() => {
          window.location.href = "consent.html";
        }, 650);
      });
    });
  }

  function initAuthenticatedLinks() {
    qsa("a[href='candidate-dashboard.html'], a[href='results.html']").forEach((link) => {
      link.addEventListener("click", (event) => {
        if (isAuthenticated()) return;
        event.preventDefault();
        sessionStorage.setItem("ttPostLoginRedirect", link.getAttribute("href"));
        showToast("Please log in to view your dashboard and reports.", "warning");
        setTimeout(() => {
          window.location.href = "login.html?required=1";
        }, 650);
      });
    });
  }

  function chartColors(alpha = 0.2) {
    const css = getComputedStyle(document.documentElement);
    return {
      primary: css.getPropertyValue("--tt-primary").trim(),
      secondary: css.getPropertyValue("--tt-secondary").trim(),
      accent: css.getPropertyValue("--tt-accent").trim(),
      fill: `rgba(114, 102, 246, ${alpha})`,
      grid: "rgba(114, 102, 246, 0.15)"
    };
  }

  function buildRadar(canvas, scores = baselineScores) {
    if (!canvas || !window.Chart) return null;
    const colors = chartColors(0.18);
    return new Chart(canvas, {
      type: "radar",
      data: {
        labels: traits.map((trait) => traitLabels[trait]),
        datasets: [{
          label: "Trait score",
          data: traits.map((trait) => scores[trait]),
          backgroundColor: colors.fill,
          borderColor: colors.primary,
          borderWidth: 2,
          pointBackgroundColor: colors.secondary
        }]
      },
      options: {
        responsive: true,
        plugins: { legend: { display: false } },
        scales: { r: { beginAtZero: true, max: 100, ticks: { stepSize: 20 }, grid: { color: colors.grid } } }
      }
    });
  }

  function buildBar(canvas, scores = baselineScores, label = "Score") {
    if (!canvas || !window.Chart) return null;
    const colors = chartColors();
    return new Chart(canvas, {
      type: "bar",
      data: {
        labels: traits.map((trait) => traitLabels[trait]),
        datasets: [{ label, data: traits.map((trait) => scores[trait]), backgroundColor: [colors.primary, colors.secondary, colors.accent, "#8edbc2", "#9098b8"], borderRadius: 7 }]
      },
      options: {
        responsive: true,
        plugins: { legend: { display: false } },
        scales: { y: { beginAtZero: true, max: 100, grid: { color: colors.grid } }, x: { grid: { display: false } } }
      }
    });
  }

  function buildLine(canvas) {
    if (!canvas || !window.Chart) return null;
    const colors = chartColors();
    return new Chart(canvas, {
      type: "line",
      data: {
        labels: ["Jan", "Feb", "Mar", "Apr", "May", "Jun"],
        datasets: [
          { label: "Openness", data: [68, 72, 75, 77, 80, 82], borderColor: colors.primary, tension: 0.35 },
          { label: "Conscientiousness", data: [62, 66, 68, 70, 72, 74], borderColor: colors.secondary, tension: 0.35 }
        ]
      },
      options: {
        responsive: true,
        plugins: { legend: { position: "bottom" } },
        scales: { y: { beginAtZero: true, max: 100, grid: { color: colors.grid } } }
      }
    });
  }

  function buildComparison(canvas, scores = baselineScores) {
    if (!canvas || !window.Chart) return null;
    const colors = chartColors();
    return new Chart(canvas, {
      type: "bar",
      data: {
        labels: traits.map((trait) => traitLabels[trait]),
        datasets: [
          { label: "Your score", data: traits.map((trait) => scores[trait]), backgroundColor: colors.primary, borderRadius: 6 },
          { label: "Scale midpoint", data: traits.map(() => 50), backgroundColor: "#c3c9e4", borderRadius: 6 }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { position: "bottom" } },
        scales: { y: { beginAtZero: true, max: 100, grid: { color: colors.grid } }, x: { grid: { display: false } } }
      }
    });
  }

  function buildHistory(canvas, history = getAssessmentHistory()) {
    if (!canvas || !window.Chart) return null;
    const colors = ["#7266f6", "#98aef8", "#f6c5a2", "#8edbc2", "#9098b8"];
    const points = history.slice(-6);
    return new Chart(canvas, {
      type: "line",
      data: {
        labels: points.map((item) => new Date(item.date).toLocaleDateString(undefined, { month: "short", day: "numeric" })),
        datasets: traits.map((trait, index) => ({
          label: traitLabels[trait],
          data: points.map((item) => item.scores[trait]),
          borderColor: colors[index],
          backgroundColor: colors[index],
          pointRadius: 4,
          tension: 0.28
        }))
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: { legend: { position: "bottom" } },
        scales: { y: { beginAtZero: true, max: 100 }, x: { grid: { display: false } } }
      }
    });
  }

  function initCommon() {
    applyTheme();
    renderNav();
    initLoading();
    initTooltips();
    initPasswordToggles();
    initPasswordMeters();
    initConsentRequiredLinks();
    initAuthenticatedLinks();
    initSessionWarning();
  }

  document.addEventListener("DOMContentLoaded", initCommon);

  return {
    traits,
    traitLabels,
    icons,
    candidates,
    baselineScores,
    sanitize,
    qs,
    qsa,
    getStoredUser,
    saveUser,
    isAuthenticated,
    setAuthenticated,
    scoreBand,
    getAssessmentHistory,
    dominantTrait,
    applyTheme,
    hasConsent,
    recordConsent,
    showToast,
    validateForm,
    buildRadar,
    buildBar,
    buildLine,
    buildComparison,
    buildHistory,
    secureFetch,
    apiUrl
  };
})();
