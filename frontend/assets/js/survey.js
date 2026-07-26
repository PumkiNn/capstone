document.addEventListener("DOMContentLoaded", async () => {
  const questions = [
    "I enjoy thinking about deep, abstract ideas and theories.",
    "I prefer keeping a regular, predictable routine over trying new things.",
    "I like using my imagination to find unique ways to solve problems.",
    "I make a clear plan for my tasks to make sure I finish them on time.",
    "I easily lose track of things or forget small details when I am busy.",
    "I like to finish my chores and duties right away instead of putting them off.",
    "I feel full of energy when I am in a big group of people, and I talk a lot.",
    "I prefer to stay in the background during conversations and let others talk.",
    "I am completely comfortable starting a conversation with people I don't know.",
    "I care deeply about keeping peace in a group and sympathy with others.",
    "I often doubt people's real intentions when they try to be nice to me.",
    "I willingly spend my free time helping my classmates or friends with their problems.",
    "I get stressed, worried, or anxious easily when plans change suddenly.",
    "I stay calm and steady even when handling an unexpected problem or crisis.",
    "I spend a lot of time overthinking past mistakes or worrying about the future."
  ];
  const reverseScored = new Set([1, 4, 7, 10, 13]);
  const journeyZones = [
    { title: "Thinking", text: "Ideas and curiosity", icon: "O", color: "openness", badge: "Thinker" },
    { title: "Planning", text: "Focus and follow-through", icon: "C", color: "conscientiousness", badge: "Planner" },
    { title: "Social Energy", text: "Groups and conversation", icon: "E", color: "extraversion", badge: "Energizer" },
    { title: "Collaboration", text: "Trust and support", icon: "A", color: "agreeableness", badge: "Collaborator" },
    { title: "Stress Response", text: "Pressure and reflection", icon: "N", color: "neuroticism", badge: "Calmer" }
  ];
  const stepCopy = [
    { title: "Thinking style", text: "Explore how you approach ideas, routines, and follow-through.", badge: "Idea Explorer" },
    { title: "Social energy", text: "Notice how you communicate, participate, and support others.", badge: "Connection Builder" },
    { title: "Stress response", text: "Finish with emotional patterns, pressure, and recovery.", badge: "Profile Complete" }
  ];
  const responseLabels = {
    5: "Strongly agree",
    4: "Agree",
    3: "Neutral",
    2: "Disagree",
    1: "Strongly disagree"
  };
  const consentCheck = TraitTracker.qs("#consentCheck");
  const startButton = TraitTracker.qs("#startAssessment");
  const surveyForm = TraitTracker.qs("#surveyForm");

  if ((consentCheck || surveyForm) && !TraitTracker.isAuthenticated()) {
    sessionStorage.setItem("ttPostLoginRedirect", "consent.html");
    window.location.replace("login.html?required=1");
    return;
  }

  if (consentCheck || surveyForm) {
    try {
      const accessResponse = await fetch(surveyForm ? "/api/assessment-access" : "/api/auth/session");
      if (accessResponse.status === 401) {
        TraitTracker.setAuthenticated(false);
        localStorage.removeItem("ttConsent");
        sessionStorage.setItem("ttPostLoginRedirect", "consent.html");
        window.location.replace("login.html?required=1");
        return;
      }
      if (surveyForm && accessResponse.status === 403) {
        localStorage.removeItem("ttConsent");
        sessionStorage.setItem("ttConsentRedirect", "assessment.html");
        window.location.replace("consent.html");
        return;
      }
      if (!accessResponse.ok) throw new Error("Security verification could not be completed.");
    } catch (error) {
      TraitTracker.showToast(error.message, "danger");
      return;
    }
  }

  if (consentCheck && startButton) {
    consentCheck.addEventListener("change", () => {
      startButton.disabled = !consentCheck.checked;
    });
    startButton.addEventListener("click", async () => {
      if (!consentCheck.checked) {
        TraitTracker.showToast("You must accept the privacy and security agreement.", "warning");
        return;
      }
      startButton.disabled = true;
      try {
        const response = await TraitTracker.secureFetch("/api/consent", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ accepted: true })
        });
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.message || "Consent could not be recorded.");
        TraitTracker.recordConsent();
        const redirectTo = sessionStorage.getItem("ttConsentRedirect") || "assessment.html";
        sessionStorage.removeItem("ttConsentRedirect");
        TraitTracker.showToast("Privacy and security consent verified.", "success");
        setTimeout(() => window.location.href = redirectTo, 450);
      } catch (error) {
        startButton.disabled = false;
        TraitTracker.showToast(error.message, "danger");
      }
    });
    return;
  }

  if (!surveyForm) return;
  if (!TraitTracker.hasConsent()) {
    sessionStorage.setItem("ttConsentRedirect", "assessment.html");
    window.location.replace("consent.html");
    return;
  }

  const milestoneHost = TraitTracker.qs("#journeyMilestones");
  if (milestoneHost) {
    milestoneHost.innerHTML = journeyZones.map((zone, index) => `
      <div class="journey-milestone" data-zone="${index}">
        <span class="journey-node journey-${zone.color}">${zone.icon}</span>
        <div><strong>${zone.title}</strong><small>Locked</small></div>
      </div>`).join("");
  }
  const badgeShelf = TraitTracker.qs("#badgeShelf");
  if (badgeShelf) {
    badgeShelf.innerHTML = journeyZones.map((zone, index) => `
      <div class="trait-badge locked" data-badge="${index}">
        <span class="journey-${zone.color}">${zone.icon}</span>
        <strong>${zone.badge}</strong>
      </div>`).join("");
  }

  const deck = TraitTracker.qs("#questionDeck");
  deck.innerHTML = questions.map((text, index) => {
    const number = index + 1;
    const zone = journeyZones[Math.floor(index / 3)];
    return `<div class="question-block journey-question-card assessment-card-deck-item" data-question-index="${index}">
      <div class="question-card-top">
        <span class="question-zone journey-${zone.color}">${zone.title}</span>
        <span class="question-count">${number} / ${questions.length}</span>
      </div>
      <div class="deck-prompt">
        <div class="deck-avatar journey-${zone.color}" aria-hidden="true">${zone.icon}</div>
        <div>
          <p class="deck-kicker">Think about your usual pattern</p>
          <h3 id="q${number}Text" class="question-title">${text}</h3>
        </div>
      </div>
      <div class="deck-sparkline" aria-hidden="true"><span></span><span></span><span></span><span></span><span></span></div>
      <div class="choice-ladder" role="radiogroup" aria-labelledby="q${number}Text" aria-required="true">${[1, 2, 3, 4, 5].map((value) => `<input id="q${number}_${value}" name="q${number}" value="${value}" type="radio"><label class="choice-tile likert-${value}" for="q${number}_${value}" aria-label="${responseLabels[value]}"><strong>${value}</strong><span>${responseLabels[value]}</span></label>`).join("")}</div>
    </div>`;
  }).join("");

  try {
    const draft = JSON.parse(localStorage.getItem("ttSurveyDraft") || "{}");
    Object.entries(draft).forEach(([name, value]) => {
      const input = TraitTracker.qs(`input[name='${name}'][value='${value}']`, surveyForm);
      if (input) input.checked = true;
    });
  } catch {}

  const steps = TraitTracker.qsa(".survey-step");
  const cards = TraitTracker.qsa(".assessment-card-deck-item", surveyForm);
  let activeStep = 0;
  let activeQuestion = 0;

  const updateProgress = () => {
    activeStep = Math.floor(activeQuestion / 5);
    steps.forEach((step, index) => step.classList.toggle("active", index === 0));
    cards.forEach((card, index) => {
      card.classList.toggle("active", index === activeQuestion);
      card.classList.toggle("answered", Boolean(TraitTracker.qs("input[type='radio']:checked", card)));
    });
    const answered = TraitTracker.qsa("input[type='radio']:checked", surveyForm).length;
    const percent = Math.round((answered / questions.length) * 100);
    const activeZone = journeyZones[Math.floor(activeQuestion / 3)];
    TraitTracker.qs("#completionPercent").textContent = `${percent}%`;
    TraitTracker.qs("#surveyProgress").style.width = `${percent}%`;
    TraitTracker.qs("#surveyProgressTrack").setAttribute("aria-valuenow", percent);
    TraitTracker.qs("#stepCounter").textContent = `Question ${activeQuestion + 1} of ${questions.length}`;
    TraitTracker.qs("#prevStep").disabled = activeQuestion === 0;
    TraitTracker.qs("#nextStep").classList.toggle("d-none", activeQuestion === questions.length - 1);
    TraitTracker.qs("#submitSurvey").classList.toggle("d-none", activeQuestion !== questions.length - 1);
    TraitTracker.qs("#activeZoneTitle").textContent = activeZone.title;
    TraitTracker.qs("#activeZoneText").textContent = activeZone.text;
    TraitTracker.qs("#sectionBadgeIcon").textContent = activeZone.icon;
    TraitTracker.qs("#sectionBadgeTitle").textContent = `${activeZone.badge} badge`;
    TraitTracker.qs("#sectionBadgeText").textContent = `${activeZone.title}: ${activeZone.text}. Answer all three cards in this zone to unlock it.`;
    const activeZoneIndex = Math.floor(activeQuestion / 3);
    TraitTracker.qsa(".journey-milestone").forEach((node, index) => {
      const zoneAnswered = TraitTracker.qsa(`.journey-question-card[data-question-index='${index * 3}'] input[type='radio']:checked, .journey-question-card[data-question-index='${index * 3 + 1}'] input[type='radio']:checked, .journey-question-card[data-question-index='${index * 3 + 2}'] input[type='radio']:checked`, surveyForm).length;
      node.classList.toggle("completed", zoneAnswered === 3);
      node.classList.toggle("active", activeZoneIndex === index);
      const status = TraitTracker.qs("small", node);
      if (status) status.textContent = zoneAnswered === 3 ? "Unlocked" : index === Math.floor(activeQuestion / 3) ? "In progress" : "Locked";
      TraitTracker.qs(`[data-badge='${index}']`)?.classList.toggle("locked", zoneAnswered !== 3);
    });
  };

  const currentStepValid = () => {
    const activeCard = cards[activeQuestion];
    const valid = Boolean(TraitTracker.qs("input[type='radio']:checked", activeCard));
    if (!valid) TraitTracker.showToast("Choose a response before moving ahead.", "warning");
    return valid;
  };

  surveyForm.addEventListener("change", () => {
    const draft = {};
    TraitTracker.qsa("input[type='radio']:checked", surveyForm).forEach((input) => {
      draft[input.name] = Number(input.value);
    });
    localStorage.setItem("ttSurveyDraft", JSON.stringify(draft));
    TraitTracker.qs("#autoSaveStatus").innerHTML = '<i class="bi bi-cloud-check" aria-hidden="true"></i> Saved just now';
    updateProgress();
  });

  TraitTracker.qs("#nextStep").addEventListener("click", () => {
    if (!currentStepValid()) return;
    activeQuestion = Math.min(activeQuestion + 1, questions.length - 1);
    updateProgress();
    surveyForm.scrollIntoView({ behavior: "smooth", block: "start" });
  });

  TraitTracker.qs("#prevStep").addEventListener("click", () => {
    activeQuestion = Math.max(activeQuestion - 1, 0);
    updateProgress();
    surveyForm.scrollIntoView({ behavior: "smooth", block: "start" });
  });

  surveyForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const answers = Array.from({ length: questions.length }, (_, index) => Number(TraitTracker.qs(`input[name='q${index + 1}']:checked`, surveyForm)?.value));
    if (answers.some((answer) => !Number.isInteger(answer))) {
      const firstMissing = answers.findIndex((answer) => !Number.isInteger(answer));
      activeQuestion = Math.max(firstMissing, 0);
      updateProgress();
      TraitTracker.showToast("Complete every card before submitting.", "warning");
      return;
    }
    const submitButton = TraitTracker.qs("#submitSurvey");
    submitButton.disabled = true;
    TraitTracker.qs(".spinner-border", submitButton).classList.remove("d-none");
    try {
      const response = await TraitTracker.secureFetch("/api/submit-survey", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ answers })
      });
      const payload = await response.json();
      if (response.status === 401) {
        TraitTracker.setAuthenticated(false);
        sessionStorage.setItem("ttPostLoginRedirect", "consent.html");
        window.location.href = "login.html?required=1";
        return;
      }
      if (response.status === 403) {
        localStorage.removeItem("ttConsent");
        window.location.href = "consent.html";
        return;
      }
      if (!response.ok) throw new Error(payload.message || "Assessment could not be submitted.");

      const scores = Object.fromEntries(Object.entries(payload.results).map(([trait, value]) => [trait, Math.round(Number(value) * 100)]));
      const adjusted = answers.map((answer, index) => reverseScored.has(index) ? 6 - answer : answer);
      const grouped = [adjusted.slice(0, 3), adjusted.slice(3, 6), adjusted.slice(6, 9), adjusted.slice(9, 12), adjusted.slice(12, 15)];
      const deviations = grouped.map((values) => {
        const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
        return Math.sqrt(values.reduce((sum, value) => sum + ((value - mean) ** 2), 0) / values.length);
      });
      const responseConsistency = Math.max(0, Math.round(100 - (deviations.reduce((sum, value) => sum + value, 0) / deviations.length / 2) * 100));
      const completedAt = new Date().toISOString();
      const history = TraitTracker.getAssessmentHistory();
      history.push({ date: completedAt, scores });
      localStorage.setItem("ttAssessmentHistory", JSON.stringify(history.slice(-12)));
      TraitTracker.saveUser({ scores, lastAssessment: completedAt, reportMeta: { answered: 15, total: 15, responseConsistency } });
      localStorage.removeItem("ttSurveyDraft");
      TraitTracker.applyTheme(scores);
      TraitTracker.showToast("Assessment securely saved. Your report is ready.", "success");
      TraitTracker.qs("#resultReveal")?.classList.remove("d-none");
      setTimeout(() => window.location.href = "results.html", 1350);
    } catch (error) {
      submitButton.disabled = false;
      TraitTracker.qs(".spinner-border", submitButton).classList.add("d-none");
      TraitTracker.showToast(error.message, "danger");
    }
  });

  updateProgress();
});
