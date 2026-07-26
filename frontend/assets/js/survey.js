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
  const sections = [
    { title: "Thinking Patterns", text: "Ideas, routines, and follow-through", icon: "bi-lightbulb", color: "openness", reward: "Thinking Patterns badge" },
    { title: "Social & Work Style", text: "Energy, planning, and collaboration", icon: "bi-people", color: "extraversion", reward: "Social & Work Style badge" },
    { title: "Emotional Patterns", text: "Trust, support, and stress response", icon: "bi-heart-pulse", color: "agreeableness", reward: "Emotional Patterns badge" }
  ];
  const traitMeta = [
    { label: "Openness", icon: "bi-palette", color: "openness" },
    { label: "Openness", icon: "bi-palette", color: "openness" },
    { label: "Openness", icon: "bi-palette", color: "openness" },
    { label: "Conscientiousness", icon: "bi-list-check", color: "conscientiousness" },
    { label: "Conscientiousness", icon: "bi-list-check", color: "conscientiousness" },
    { label: "Conscientiousness", icon: "bi-list-check", color: "conscientiousness" },
    { label: "Extraversion", icon: "bi-megaphone", color: "extraversion" },
    { label: "Extraversion", icon: "bi-megaphone", color: "extraversion" },
    { label: "Extraversion", icon: "bi-megaphone", color: "extraversion" },
    { label: "Agreeableness", icon: "bi-heart", color: "agreeableness" },
    { label: "Agreeableness", icon: "bi-heart", color: "agreeableness" },
    { label: "Agreeableness", icon: "bi-heart", color: "agreeableness" },
    { label: "Neuroticism", icon: "bi-cloud-rain", color: "neuroticism" },
    { label: "Neuroticism", icon: "bi-cloud-rain", color: "neuroticism" },
    { label: "Neuroticism", icon: "bi-cloud-rain", color: "neuroticism" }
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

  const journey = TraitTracker.qs("#assessmentJourney");
  if (journey) {
    journey.innerHTML = sections.map((section, index) => `
      <div class="journey-step" data-step="${index}">
        <span class="journey-step-icon trait-${section.color}"><i class="bi ${section.icon}" aria-hidden="true"></i></span>
        <div><strong>${section.title}</strong><small>${section.text}</small></div>
      </div>`).join("");
  }

  const sectionBadges = TraitTracker.qs("#sectionBadges");
  if (sectionBadges) {
    sectionBadges.innerHTML = sections.map((section, index) => `
      <span class="section-badge locked" data-section-badge="${index}">
        <i class="bi ${section.icon}" aria-hidden="true"></i>${section.title}
      </span>`).join("");
  }

  const profileDots = TraitTracker.qs("#profileDots");
  if (profileDots) {
    profileDots.innerHTML = ["O", "C", "E", "A", "N"].map((letter, index) => `<span data-dot="${index}">${letter}</span>`).join("");
  }

  ["step1Questions", "step2Questions", "step3Questions"].forEach((hostId, stepIndex) => {
    const host = TraitTracker.qs(`#${hostId}`);
    host.innerHTML = questions.slice(stepIndex * 5, stepIndex * 5 + 5).map((text, index) => {
      const number = stepIndex * 5 + index + 1;
      const trait = traitMeta[number - 1];
      return `<div class="question-block assessment-question-card mb-4" data-question-index="${number - 1}">
        <div class="question-card-heading">
          <span class="question-number">${number}</span>
          <span class="question-trait trait-${trait.color}"><i class="bi ${trait.icon}" aria-hidden="true"></i>${trait.label}</span>
        </div>
        <p id="q${number}Text" class="question-text">${text}</p>
        <div class="likert-grid" role="radiogroup" aria-labelledby="q${number}Text" aria-required="true">${[5, 4, 3, 2, 1].map((value) => `<input id="q${number}_${value}" name="q${number}" value="${value}" type="radio"><label for="q${number}_${value}" aria-label="${responseLabels[value]}"><span>${responseLabels[value]}</span></label>`).join("")}</div>
      </div>`;
    }).join("");
  });

  try {
    const draft = JSON.parse(localStorage.getItem("ttSurveyDraft") || "{}");
    Object.entries(draft).forEach(([name, value]) => {
      const input = TraitTracker.qs(`input[name='${name}'][value='${value}']`, surveyForm);
      if (input) input.checked = true;
    });
  } catch {}

  const steps = TraitTracker.qsa(".survey-step");
  let activeStep = 0;

  const updateProgress = () => {
    steps.forEach((step, index) => step.classList.toggle("active", index === activeStep));
    TraitTracker.qsa(".assessment-question-card", surveyForm).forEach((card) => {
      card.classList.toggle("answered", Boolean(TraitTracker.qs("input[type='radio']:checked", card)));
    });
    const answered = TraitTracker.qsa("input[type='radio']:checked", surveyForm).length;
    const percent = Math.round((answered / questions.length) * 100);
    TraitTracker.qs("#completionPercent").textContent = `${percent}%`;
    TraitTracker.qs("#surveyProgress").style.width = `${percent}%`;
    TraitTracker.qs("#surveyProgressTrack").setAttribute("aria-valuenow", percent);
    TraitTracker.qs("#stepCounter").textContent = `Step ${activeStep + 1} of ${steps.length}`;
    const xp = answered * 10;
    TraitTracker.qs("#xpScore").textContent = `${xp} / 150`;
    TraitTracker.qs("#xpProgress").style.width = `${percent}%`;
    TraitTracker.qs("#prevStep").disabled = activeStep === 0;
    TraitTracker.qs("#nextStep").classList.toggle("d-none", activeStep === steps.length - 1);
    TraitTracker.qs("#submitSurvey").classList.toggle("d-none", activeStep !== steps.length - 1);
    const currentSectionAnswered = TraitTracker.qsa("input[type='radio']:checked", steps[activeStep]).length;
    const currentSection = sections[activeStep];
    const remaining = Math.max(5 - currentSectionAnswered, 0);
    TraitTracker.qs("#missionTitle").textContent = currentSection.title;
    TraitTracker.qs("#missionText").textContent = remaining === 0 ? `${currentSection.reward} earned. Continue when you are ready.` : `${remaining} ${remaining === 1 ? "response" : "responses"} left to complete ${currentSection.title}.`;
    TraitTracker.qs("#missionCount").textContent = `${currentSectionAnswered} / 5`;
    TraitTracker.qs("#missionRemaining").textContent = remaining === 0 ? "Unlocked" : `${remaining} left`;
    TraitTracker.qs("#missionIcon").className = `bi ${currentSection.icon}`;
    const nextIncomplete = sections.find((section, index) => TraitTracker.qsa("input[type='radio']:checked", steps[index]).length < 5);
    TraitTracker.qs("#nextUnlock").textContent = nextIncomplete ? `Next badge: ${nextIncomplete.title}` : "All section badges earned";
    TraitTracker.qsa(".journey-step").forEach((item, index) => {
      const sectionAnswered = TraitTracker.qsa("input[type='radio']:checked", steps[index]).length;
      item.classList.toggle("active", index === activeStep);
      item.classList.toggle("complete", sectionAnswered === 5);
      TraitTracker.qs(`[data-section-badge='${index}']`)?.classList.toggle("locked", sectionAnswered !== 5);
    });
    TraitTracker.qsa("#profileDots span").forEach((dot, index) => {
      const traitAnswered = TraitTracker.qsa(`.assessment-question-card[data-question-index='${index * 3}'] input[type='radio']:checked, .assessment-question-card[data-question-index='${index * 3 + 1}'] input[type='radio']:checked, .assessment-question-card[data-question-index='${index * 3 + 2}'] input[type='radio']:checked`, surveyForm).length;
      dot.classList.toggle("active", traitAnswered > 0);
      dot.classList.toggle("complete", traitAnswered === 3);
    });
  };

  TraitTracker.qs("#clearDraft")?.addEventListener("click", () => {
    localStorage.removeItem("ttSurveyDraft");
    TraitTracker.qsa("input[type='radio']:checked", surveyForm).forEach((input) => {
      input.checked = false;
    });
    activeStep = 0;
    TraitTracker.qs("#autoSaveStatus").innerHTML = '<i class="bi bi-cloud" aria-hidden="true"></i> Saved responses cleared';
    updateProgress();
    TraitTracker.showToast("Saved draft cleared. You can start fresh.", "success");
    surveyForm.scrollIntoView({ behavior: "smooth", block: "start" });
  });

  const currentStepValid = () => {
    const blocks = TraitTracker.qsa(".question-block", steps[activeStep]);
    const valid = blocks.every((block) => TraitTracker.qs("input[type='radio']:checked", block));
    if (!valid) TraitTracker.showToast("Please answer every question in this step.", "warning");
    return valid;
  };

  surveyForm.addEventListener("change", (event) => {
    const draft = {};
    TraitTracker.qsa("input[type='radio']:checked", surveyForm).forEach((input) => {
      draft[input.name] = Number(input.value);
    });
    localStorage.setItem("ttSurveyDraft", JSON.stringify(draft));
    TraitTracker.qs("#autoSaveStatus").innerHTML = '<i class="bi bi-cloud-check" aria-hidden="true"></i> Saved just now';
    const changedCard = event.target.closest(".assessment-question-card");
    if (changedCard) {
      changedCard.classList.remove("answer-pop");
      requestAnimationFrame(() => changedCard.classList.add("answer-pop"));
    }
    updateProgress();
  });

  TraitTracker.qs("#nextStep").addEventListener("click", () => {
    if (!currentStepValid()) return;
    TraitTracker.showToast(`${sections[activeStep].reward} earned.`, "success");
    activeStep = Math.min(activeStep + 1, steps.length - 1);
    updateProgress();
    surveyForm.scrollIntoView({ behavior: "smooth", block: "start" });
  });

  TraitTracker.qs("#prevStep").addEventListener("click", () => {
    activeStep = Math.max(activeStep - 1, 0);
    updateProgress();
    surveyForm.scrollIntoView({ behavior: "smooth", block: "start" });
  });

  surveyForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (!currentStepValid()) return;
    const answers = Array.from({ length: questions.length }, (_, index) => Number(TraitTracker.qs(`input[name='q${index + 1}']:checked`, surveyForm)?.value));
    if (answers.some((answer) => !Number.isInteger(answer))) {
      TraitTracker.showToast("Please answer all 15 questions.", "warning");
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
      setTimeout(() => window.location.href = "results.html", 600);
    } catch (error) {
      submitButton.disabled = false;
      TraitTracker.qs(".spinner-border", submitButton).classList.add("d-none");
      TraitTracker.showToast(error.message, "danger");
    }
  });

  updateProgress();
});
