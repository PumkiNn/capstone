document.addEventListener("DOMContentLoaded", async () => {
  const list = TraitTracker.qs("#candidateList");
  const search = TraitTracker.qs("#candidateSearch");
  const filter = TraitTracker.qs("#traitFilter");
  const jobTraits = TraitTracker.qs("#jobTraits");
  const generateButton = TraitTracker.qs("[data-generate-matches]");
  let candidates = [];

  const selectedTraits = () => {
    const value = jobTraits?.value || "conscientiousness,openness";
    return value.split(",").map((trait) => trait.trim()).filter(Boolean);
  };

  const render = () => {
    if (!list) return;
    const term = (search?.value || "").toLowerCase();
    const trait = filter?.value || "all";
    const filtered = candidates.filter((candidate) => {
      const matchesTerm = candidate.name.toLowerCase().includes(term) || candidate.role.toLowerCase().includes(term);
      const matchesTrait = trait === "all" || candidate.dominant === trait;
      return matchesTerm && matchesTrait;
    });
    list.innerHTML = filtered.map((candidate) => `
      <div class="col-md-6 col-xl-4">
        <article class="tt-card">
          <div class="d-flex justify-content-between gap-3">
            <div>
              <h2 class="h5 mb-1">${TraitTracker.sanitize(candidate.name)}</h2>
              <p class="text-muted mb-2">${TraitTracker.sanitize(candidate.role)}</p>
            </div>
            <span class="badge text-bg-success align-self-start">${candidate.match || candidate.scores[candidate.dominant]}%</span>
          </div>
          <p class="small mb-3">Dominant trait: <strong>${TraitTracker.traitLabels[candidate.dominant]}</strong></p>
          <div class="d-grid gap-2">
            <button class="btn btn-outline-primary btn-sm" type="button" data-bs-toggle="modal" data-bs-target="#candidateMatchModal">View match profile</button>
          </div>
        </article>
      </div>`).join("") || '<p class="text-muted">No candidates match the current search.</p>';
  };

  const loadCandidates = async () => {
    try {
      const response = await fetch(TraitTracker.apiUrl("/api/company/candidates"), { credentials: "include" });
      if (response.status === 401 || response.status === 403) {
        TraitTracker.showToast("Company access requires a company or admin account.", "warning");
        setTimeout(() => window.location.href = "login.html?required=1", 700);
        return;
      }
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.message || "Unable to load candidates.");
      candidates = payload.candidates.length ? payload.candidates : TraitTracker.candidates;
      render();
    } catch (error) {
      candidates = TraitTracker.candidates;
      render();
      TraitTracker.showToast(error.message === "Failed to fetch" ? "Using local candidate sample because the server is unavailable." : error.message, "warning");
    }
  };

  generateButton?.addEventListener("click", async () => {
    generateButton.disabled = true;
    try {
      const response = await TraitTracker.secureFetch("/api/company/matches", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ preferred_traits: selectedTraits() })
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.message || "Unable to generate matches.");
      candidates = payload.matches;
      render();
      TraitTracker.buildBar(TraitTracker.qs("#matchingChart"), candidates[0]?.scores || TraitTracker.baselineScores, "Top match");
      TraitTracker.showToast("Candidate matches generated.", "success");
    } catch (error) {
      TraitTracker.showToast(error.message === "Failed to fetch" ? "The server could not be reached." : error.message, "danger");
    } finally {
      generateButton.disabled = false;
    }
  });

  search?.addEventListener("input", render);
  filter?.addEventListener("change", render);
  await loadCandidates();
  TraitTracker.buildBar(TraitTracker.qs("#matchingChart"), { openness: 86, conscientiousness: 91, extraversion: 72, agreeableness: 78, neuroticism: 34 }, "Ideal profile");
});
