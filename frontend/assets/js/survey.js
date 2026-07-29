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
  const traitZones = [
    { key: "openness", name: "Idea board", trait: "Openness", detail: "Ideas and imagination", color: "#8D8BEF", icon: "bi-lightbulb", item: "Sketches" },
    { key: "conscientiousness", name: "Planning desk", trait: "Conscientiousness", detail: "Structure and follow-through", color: "#98AEF8", icon: "bi-list-check", item: "Checklist" },
    { key: "extraversion", name: "Discussion notes", trait: "Extraversion", detail: "Conversation and confidence", color: "#EBA97F", icon: "bi-megaphone", item: "Presentation" },
    { key: "agreeableness", name: "Team corner", trait: "Agreeableness", detail: "Trust and support", color: "#6FC7AB", icon: "bi-people", item: "Team notes" },
    { key: "neuroticism", name: "Calm corner", trait: "Neuroticism", detail: "Pressure and reflection", color: "#9098B8", icon: "bi-cloud-rain", item: "Reflection" }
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
      const accessResponse = await fetch(TraitTracker.apiUrl(surveyForm ? "/api/assessment-access" : "/api/auth/session"), { credentials: "include" });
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
  localStorage.removeItem("ttSurveyDraft");

  const questionZoneIndex = (questionIndex) => Math.floor(questionIndex / 3);
  const zoneAnsweredCount = (zoneIndex) => Array.from({ length: 3 }, (_, index) => zoneIndex * 3 + index + 1)
    .filter((number) => TraitTracker.qs(`input[name='q${number}']:checked`, surveyForm)).length;
  const renderWorkspaceBuilder = () => {
    const workspaceBuilder = TraitTracker.qs("#workspaceBuilder");
    if (!workspaceBuilder) return;
    workspaceBuilder.innerHTML = `<div class="jx-path">
      ${traitZones.map((zone) => `<div class="jx-milestone locked" data-workspace-zone="${zone.key}" style="--zone-color:${zone.color}">
        <b class="jx-milestone-orb"><i class="bi ${zone.icon}" aria-hidden="true"></i></b>
        <strong class="jx-milestone-name">${zone.trait}</strong>
        <span class="jx-milestone-count">0 / 3</span>
      </div>`).join("")}
    </div>`;
  };

  renderWorkspaceBuilder();

  const questionDeck = TraitTracker.qs("#questionDeck");
  questionDeck.innerHTML = questions.map((text, index) => {
    const number = index + 1;
    const zone = traitZones[questionZoneIndex(index)];
    return `<div class="question-block game-question" data-question-index="${index}">
      <div class="jx-badge" style="--zone-color:${zone.color}"><i class="bi ${zone.icon}" aria-hidden="true"></i>${zone.detail}</div>
      <p id="q${number}Text" class="jx-question">${text}</p>
      <p class="jx-hint">Choose what feels most true for you</p>
      <div class="jx-answers" role="radiogroup" aria-labelledby="q${number}Text" aria-required="true">
        ${[1, 2, 3, 4, 5].map((value) => `<input id="q${number}_${value}" name="q${number}" value="${value}" type="radio"><label for="q${number}_${value}" aria-label="${responseLabels[value]}"><span class="jx-hex"><span class="jx-face"></span><span class="jx-sparks" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i></span><span class="jx-value">${value}</span></span><span class="jx-name">${responseLabels[value]}</span></label>`).join("")}
      </div>
    </div>`;
  }).join("");

  const questionDots = TraitTracker.qs("#questionDots");
  if (questionDots) {
    questionDots.innerHTML = questions.map((_, index) => `<button type="button" data-question-dot="${index}" aria-label="Go to question ${index + 1}">${index + 1}</button>`).join("");
  }

  const questionsCards = TraitTracker.qsa(".game-question", surveyForm);
  let activeQuestion = 0;

  // Page-turn transition. The outgoing card fades, blurs and drifts upward while
  // updateProgress() reveals the incoming one. Presentation only: activeQuestion,
  // validation and the stored answers are untouched.
  const beginPageTurn = () => {
    const shell = TraitTracker.qs(".jx-shell");
    if (shell) {
      shell.classList.add("is-turning");
      setTimeout(() => shell.classList.remove("is-turning"), 900);
    }
    const card = questionsCards[activeQuestion];
    if (!card) return;
    card.classList.add("is-leaving");
    setTimeout(() => card.classList.remove("is-leaving"), 420);
  };

  const updateProgress = () => {
    const activeZoneIndex = questionZoneIndex(activeQuestion);
    // Presentational only: lets the ambient background pick up the current
    // zone's accent so the scene shifts as the journey moves between traits.
    const shellEl = TraitTracker.qs(".jx-shell");
    if (shellEl) {
      shellEl.style.setProperty("--jx-zone", traitZones[activeZoneIndex].color);
      shellEl.dataset.zone = traitZones[activeZoneIndex].key;
    }
    questionsCards.forEach((card, index) => {
      card.classList.toggle("active", index === activeQuestion);
      card.classList.toggle("answered", Boolean(TraitTracker.qs("input[type='radio']:checked", card)));
    });
    const answered = TraitTracker.qsa("input[type='radio']:checked", surveyForm).length;
    const percent = Math.round((answered / questions.length) * 100);
    TraitTracker.qs("#completionPercent").textContent = `${percent}%`;
    TraitTracker.qs("#surveyProgress").style.width = `${percent}%`;
    TraitTracker.qs("#surveyProgressTrack").setAttribute("aria-valuenow", percent);
    TraitTracker.qs("#stepCounter").textContent = `Question ${activeQuestion + 1} of ${questions.length}`;
    TraitTracker.qs("#prevStep").disabled = activeQuestion === 0;
    TraitTracker.qs("#nextStep").classList.toggle("d-none", activeQuestion === questions.length - 1);
    TraitTracker.qs("#submitSurvey").classList.toggle("d-none", activeQuestion !== questions.length - 1);
    TraitTracker.qs("#questionStageCount").textContent = `${activeQuestion + 1} / ${questions.length}`;
    TraitTracker.qs("#currentZoneLabel").textContent = `${traitZones[activeZoneIndex].trait} zone`;
    TraitTracker.qs("#questionStageTitle").textContent = traitZones[activeZoneIndex].detail;

    let completedZones = 0;
    traitZones.forEach((zone, index) => {
      const count = zoneAnsweredCount(index);
      const complete = count === 3;
      if (complete) completedZones += 1;
      const zoneElement = TraitTracker.qs(`[data-workspace-zone='${zone.key}']`);
      zoneElement?.classList.toggle("locked", count === 0);
      zoneElement?.classList.toggle("active", count > 0 && !complete);
      zoneElement?.classList.toggle("complete", complete);
      zoneElement?.classList.toggle("current", index === activeZoneIndex);
      const zoneStatus = TraitTracker.qs("span", zoneElement);
      if (zoneStatus) zoneStatus.textContent = complete ? "Added" : `${count} / 3`;
    });

    const remaining = questions.length - answered;
    TraitTracker.qs("#profileBuildText").textContent = completedZones === 5 ? "Your full workspace is ready for the final report." : `${completedZones} of 5 workspace areas added. ${remaining} questions left.`;
    TraitTracker.qs("#journeyMessage").textContent = completedZones === 5 ? "Your workspace is complete" : `${traitZones[activeZoneIndex].name} is taking shape`;
    TraitTracker.qsa("#questionDots button").forEach((dot, index) => {
      dot.classList.toggle("active", index === activeQuestion);
      dot.classList.toggle("answered", Boolean(TraitTracker.qs(`input[name='q${index + 1}']:checked`, surveyForm)));
    });
  };

  const currentStepValid = () => {
    const valid = Boolean(TraitTracker.qs("input[type='radio']:checked", questionsCards[activeQuestion]));
    if (!valid) TraitTracker.showToast("Choose a response before moving ahead.", "warning");
    return valid;
  };

  surveyForm.addEventListener("change", () => {
    TraitTracker.qs("#autoSaveStatus").innerHTML = '<i class="bi bi-cloud-check" aria-hidden="true"></i> Saved just now';
    updateProgress();
  });

  TraitTracker.qs("#nextStep").addEventListener("click", () => {
    if (!currentStepValid()) return;
    const previousZone = questionZoneIndex(activeQuestion);
    beginPageTurn();
    activeQuestion = Math.min(activeQuestion + 1, questions.length - 1);
    updateProgress();
    surveyForm.scrollIntoView({ behavior: "smooth", block: "start" });
  });

  TraitTracker.qs("#prevStep").addEventListener("click", () => {
    beginPageTurn();
    activeQuestion = Math.max(activeQuestion - 1, 0);
    updateProgress();
    surveyForm.scrollIntoView({ behavior: "smooth", block: "start" });
  });

  TraitTracker.qs("#questionDots")?.addEventListener("click", (event) => {
    const target = event.target.closest("button[data-question-dot]");
    if (!target) return;
    const questionIndex = Number(target.dataset.questionDot);
    const canJump = questionIndex <= activeQuestion || Array.from({ length: questionIndex }, (_, index) => TraitTracker.qs(`input[name='q${index + 1}']:checked`, surveyForm)).every(Boolean);
    if (!canJump) {
      TraitTracker.showToast("Complete earlier questions before jumping ahead.", "warning");
      return;
    }
    beginPageTurn();
    activeQuestion = questionIndex;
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
      setTimeout(() => window.location.href = "results.html", 600);
    } catch (error) {
      submitButton.disabled = false;
      TraitTracker.qs(".spinner-border", submitButton).classList.add("d-none");
      TraitTracker.showToast(error.message, "danger");
    }
  });

  updateProgress();
});
