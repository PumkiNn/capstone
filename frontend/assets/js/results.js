document.addEventListener("DOMContentLoaded", () => {
  if (!TraitTracker.isAuthenticated()) {
    sessionStorage.setItem("ttPostLoginRedirect", "results.html");
    window.location.replace("login.html?required=1");
    return;
  }
  const user = TraitTracker.getStoredUser();
  const scores = user.scores || TraitTracker.baselineScores;
  const dominant = TraitTracker.applyTheme(scores);
  TraitTracker.traits.forEach((trait) => document.body.classList.toggle(`dashboard-${trait}`, trait === dominant));
  const history = TraitTracker.getAssessmentHistory();
  const reportHistory = history.length ? history : [{ date: user.lastAssessment || new Date().toISOString(), scores }];
  const sortedTraits = [...TraitTracker.traits].sort((a, b) => scores[b] - scores[a]);
  const dominantGap = scores[sortedTraits[0]] - scores[sortedTraits[1]];

  const radarChart = TraitTracker.buildRadar(TraitTracker.qs("#resultRadar"), scores);
  const barChart = TraitTracker.buildBar(TraitTracker.qs("#comparisonChart"), scores, "Your score");
  const midpointChart = TraitTracker.buildComparison(TraitTracker.qs("#midpointChart"), scores);
  const historyChart = TraitTracker.buildHistory(TraitTracker.qs("#resultHistoryChart"), reportHistory);

  const traitInterpretations = {
    openness: {
      Low: "You may prefer familiar methods, practical information, and ideas with an immediate application.",
      Moderate: "You can balance curiosity with practicality, exploring new ideas when they serve a clear purpose.",
      High: "You are likely drawn to imagination, learning, experimentation, and different ways of seeing a problem."
    },
    conscientiousness: {
      Low: "You may work best with flexibility and room to adapt rather than tightly fixed plans.",
      Moderate: "You can use structure when it helps while remaining adaptable when priorities change.",
      High: "You are likely to value planning, reliability, organization, and completing commitments carefully."
    },
    extraversion: {
      Low: "You may prefer quieter settings, focused interaction, and time alone to restore your energy.",
      Moderate: "You can enjoy social engagement while also valuing independent or lower-stimulation work.",
      High: "You are likely energized by interaction, visible activity, discussion, and expressive communication."
    },
    agreeableness: {
      Low: "You may prioritize directness, independent judgment, and critical evaluation over social harmony.",
      Moderate: "You can combine cooperation with healthy skepticism and clear personal boundaries.",
      High: "You are likely attentive to cooperation, empathy, trust, and maintaining supportive relationships."
    },
    neuroticism: {
      Low: "You may remain emotionally steady under pressure and recover relatively quickly after setbacks.",
      Moderate: "Your sensitivity to stress may vary with context, support, workload, and predictability.",
      High: "You may detect risk and emotional changes quickly and benefit from clear expectations and recovery routines."
    }
  };

  const dynamicReport = {
    openness: {
      narrative: "Your strongest pattern is curiosity and comfort with new concepts. You may enjoy work involving research, discovery, design thinking, or thoughtful experimentation.",
      strengths: ["Creative problem solving", "Comfort with new ideas", "Curiosity and imagination"],
      growth: ["Prioritize the strongest ideas", "Add structure to broad projects", "Balance exploration with completion"],
      insight: "Your profile suggests you are energized by exploration and original thinking. Your interface uses expressive accents and idea-focused guidance because openness is your strongest result."
    },
    conscientiousness: {
      narrative: "Your strongest pattern is reliable planning and follow-through. You may perform well in work requiring ownership, precision, organization, and long-term goals.",
      strengths: ["Reliable follow-through", "Organized planning", "Careful attention to quality"],
      growth: ["Leave room for flexibility", "Avoid over-planning small decisions", "Share progress before it feels perfect"],
      insight: "Your profile suggests a structured, goal-oriented style. Your interface emphasizes hierarchy, completion, and clear next actions because conscientiousness is your strongest result."
    },
    extraversion: {
      narrative: "Your strongest pattern is social energy and visible momentum. You may thrive in stakeholder-facing, facilitation, growth, communication, or leadership environments.",
      strengths: ["Confident communication", "High social energy", "Comfort leading discussion"],
      growth: ["Make space for quieter voices", "Pause before fast decisions", "Protect recovery time after interaction"],
      insight: "Your profile suggests you gain momentum through people and interaction. Your interface uses warmer energetic accents and sharing actions because extraversion is your strongest result."
    },
    agreeableness: {
      narrative: "Your strongest pattern is empathy and cooperation. You may be especially effective in work centered on service, trust-building, research, support, or team coordination.",
      strengths: ["Supportive collaboration", "Empathy and trust-building", "Conflict-sensitive teamwork"],
      growth: ["Set boundaries when needed", "State preferences clearly", "Balance harmony with direct feedback"],
      insight: "Your profile suggests a warm, cooperative style. Your interface emphasizes supportive language and softer visual cues because agreeableness is your strongest result."
    },
    neuroticism: {
      narrative: "Your strongest pattern is sensitivity to stress and environmental change. Predictable routines, clear priorities, recovery time, and supportive feedback may help you work at your best.",
      strengths: ["Early risk awareness", "Thoughtful reflection", "Sensitivity to stress signals"],
      growth: ["Use routines during uncertainty", "Break large tasks into smaller steps", "Seek clarity before pressure builds"],
      insight: "Your profile suggests you notice emotional and environmental changes quickly. Your interface reduces visual noise and foregrounds calm, clear actions because neuroticism is your strongest result."
    }
  };

  const report = dynamicReport[dominant];
  TraitTracker.qs("#resultNarrative").textContent = report.narrative;
  TraitTracker.qs("#assessmentCompletion").textContent = `${user.reportMeta?.answered || 15} of ${user.reportMeta?.total || 15}`;
  TraitTracker.qs("#responseConsistency").textContent = user.reportMeta?.responseConsistency == null ? "Not available" : `${user.reportMeta.responseConsistency}%`;
  TraitTracker.qs("#dominantGap").textContent = `${dominantGap} point${dominantGap === 1 ? "" : "s"}`;
  TraitTracker.qs("#assessmentDate").textContent = user.lastAssessment ? new Date(user.lastAssessment).toLocaleDateString() : "Current session";
  TraitTracker.qs("#historyEmpty")?.classList.toggle("d-none", reportHistory.length > 1);

  const cards = TraitTracker.qs("#resultTraitCards");
  cards.innerHTML = TraitTracker.traits.map((trait) => {
    const band = TraitTracker.scoreBand(scores[trait]);
    return `<div class="col-md-6 col-xl"><article class="tt-card result-score-card ${trait === dominant ? "dominant-card" : ""}">
      <div class="d-flex justify-content-between align-items-start gap-2"><span class="trait-icon"><i class="bi ${TraitTracker.icons[trait]}" aria-hidden="true"></i></span><span class="score-band score-band-${band.toLowerCase()}">${band}</span></div>
      <p class="text-muted small mb-1 mt-3">${TraitTracker.traitLabels[trait]}</p><h2 class="h3">${scores[trait]}%</h2>
      <div class="progress" role="progressbar" aria-label="${TraitTracker.traitLabels[trait]} score" aria-valuenow="${scores[trait]}" aria-valuemin="0" aria-valuemax="100"><div class="progress-bar" style="width:${scores[trait]}%"></div></div>
    </article></div>`;
  }).join("");

  const fillList = (selector, items) => {
    TraitTracker.qs(selector).innerHTML = items.map((item) => `<li>${TraitTracker.sanitize(item)}</li>`).join("");
  };
  fillList("#strengthList", report.strengths);
  fillList("#growthList", report.growth);
  TraitTracker.qs("#insightText").textContent = report.insight;

  TraitTracker.qs("#scoreSummaryBody").innerHTML = sortedTraits.map((trait, index) => {
    const relation = index === 0 ? "Highest score" : index === sortedTraits.length - 1 ? "Lowest score" : `${scores[sortedTraits[0]] - scores[trait]} points below highest`;
    return `<tr><th scope="row">${TraitTracker.traitLabels[trait]}</th><td>${scores[trait]}%</td><td>${TraitTracker.scoreBand(scores[trait])}</td><td>${relation}</td></tr>`;
  }).join("");
  TraitTracker.qs("#chartTextSummary").textContent = sortedTraits.map((trait) => `${TraitTracker.traitLabels[trait]} ${scores[trait]} percent, ${TraitTracker.scoreBand(scores[trait]).toLowerCase()}`).join("; ") + ".";

  TraitTracker.qs("#traitInterpretations").innerHTML = TraitTracker.traits.map((trait) => {
    const band = TraitTracker.scoreBand(scores[trait]);
    return `<article><div><span class="score-band score-band-${band.toLowerCase()}">${band}</span><strong>${TraitTracker.traitLabels[trait]}</strong><span>${scores[trait]}%</span></div><p>${traitInterpretations[trait][band]}</p></article>`;
  }).join("");

  const imageAsDataUrl = async (url) => {
    const response = await fetch(url);
    const blob = await response.blob();
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.readAsDataURL(blob);
    });
  };

  const setButtonMessage = (button, html, delay = 1800) => {
    if (!button) return;
    const original = button.innerHTML;
    button.innerHTML = html;
    setTimeout(() => {
      button.innerHTML = original;
    }, delay);
  };

  const downloadPdf = async () => {
    if (!window.jspdf?.jsPDF) {
      TraitTracker.showToast("The PDF library could not be loaded. Please try again.", "danger");
      return;
    }
    const button = TraitTracker.qs("#downloadReport");
    button.disabled = true;
    button.setAttribute("aria-busy", "true");
    try {
      const { jsPDF } = window.jspdf;
      const doc = new jsPDF({ unit: "mm", format: "a4" });
      const pageWidth = doc.internal.pageSize.getWidth();
      const pageHeight = doc.internal.pageSize.getHeight();
      const margin = 18;
      const usableWidth = pageWidth - margin * 2;
      let y = 0;
      const accent = [114, 102, 246];
      const teal = [44, 74, 71];
      const muted = [86, 101, 110];
      const pale = [244, 247, 255];
      const ensureSpace = (height) => {
        if (y + height <= pageHeight - margin) return;
        addFooter();
        doc.addPage();
        drawPageBackground();
        y = 24;
      };
      const drawPageBackground = () => {
        doc.setFillColor(252, 253, 255);
        doc.rect(0, 0, pageWidth, pageHeight, "F");
        doc.setFillColor(243, 239, 255);
        doc.circle(pageWidth - 16, 18, 34, "F");
        doc.setFillColor(235, 252, 248);
        doc.circle(0, pageHeight - 20, 38, "F");
      };
      const addFooter = () => {
        const page = doc.internal.getNumberOfPages();
        doc.setFont("helvetica", "normal");
        doc.setFontSize(8);
        doc.setTextColor(120, 128, 140);
        doc.text("TraitTracker personality report", margin, pageHeight - 9);
        doc.text(String(page), pageWidth - margin, pageHeight - 9, { align: "right" });
      };
      const addHeading = (text, size = 13) => {
        ensureSpace(10);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(size);
        doc.setTextColor(...teal);
        doc.text(text, margin, y);
        y += 7;
      };
      const addParagraph = (text, width = usableWidth) => {
        doc.setFont("helvetica", "normal");
        doc.setFontSize(9.5);
        doc.setTextColor(...muted);
        const lines = doc.splitTextToSize(text, width);
        ensureSpace(lines.length * 5 + 4);
        doc.text(lines, margin, y);
        y += lines.length * 4.8 + 5;
      };
      const addCard = (x, top, width, height, title, bodyLines) => {
        doc.setFillColor(...pale);
        doc.setDrawColor(222, 226, 245);
        doc.roundedRect(x, top, width, height, 4, 4, "FD");
        doc.setFont("helvetica", "bold");
        doc.setFontSize(10);
        doc.setTextColor(...teal);
        doc.text(title, x + 6, top + 9);
        doc.setFont("helvetica", "normal");
        doc.setFontSize(8.5);
        doc.setTextColor(...muted);
        bodyLines.forEach((line, index) => doc.text(line, x + 6, top + 17 + index * 5));
      };
      const addScoreTable = () => {
        ensureSpace(64);
        addHeading("Big Five score summary");
        const tableTop = y;
        doc.setFillColor(247, 249, 255);
        doc.setDrawColor(220, 226, 246);
        doc.roundedRect(margin, tableTop, usableWidth, 48, 3, 3, "FD");
        doc.setFont("helvetica", "bold");
        doc.setFontSize(8.5);
        doc.setTextColor(...muted);
        doc.text("Trait", margin + 6, tableTop + 8);
        doc.text("Score", margin + 88, tableTop + 8);
        doc.text("Range", margin + 120, tableTop + 8);
        TraitTracker.traits.forEach((trait, index) => {
          const rowY = tableTop + 16 + index * 6;
          doc.setFont("helvetica", "normal");
          doc.setTextColor(...teal);
          doc.text(TraitTracker.traitLabels[trait], margin + 6, rowY);
          doc.text(`${scores[trait]}%`, margin + 88, rowY);
          doc.text(TraitTracker.scoreBand(scores[trait]), margin + 120, rowY);
          doc.setFillColor(...accent);
          doc.rect(margin + 150, rowY - 3.2, (scores[trait] / 100) * 32, 2.3, "F");
          doc.setDrawColor(224, 228, 244);
          doc.rect(margin + 150, rowY - 3.2, 32, 2.3);
        });
        y = tableTop + 58;
      };

      drawPageBackground();
      const logo = await imageAsDataUrl("assets/images/traittracker-logo-hd.svg");
      doc.addImage(logo, "SVG", margin, 13, 20, 15);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(20);
      doc.setTextColor(...teal);
      doc.text("TraitTracker Report", 42, 21);
      doc.setFontSize(8.5);
      doc.setFont("helvetica", "normal");
      doc.setTextColor(...muted);
      doc.text(`Prepared for ${user.name || user.email}`, 42, 27);
      doc.text(new Date().toLocaleDateString(), pageWidth - margin, 21, { align: "right" });
      y = 42;

      doc.setFillColor(244, 239, 255);
      doc.setDrawColor(218, 207, 255);
      doc.roundedRect(margin, y, usableWidth, 34, 5, 5, "FD");
      doc.setFont("helvetica", "bold");
      doc.setFontSize(17);
      doc.setTextColor(...accent);
      doc.text(`${TraitTracker.traitLabels[dominant]} ${scores[dominant]}%`, margin + 8, y + 13);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      doc.setTextColor(...teal);
      doc.text("Dominant trait", margin + 8, y + 23);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(24);
      doc.text(`${Math.round(TraitTracker.traits.reduce((sum, trait) => sum + scores[trait], 0) / TraitTracker.traits.length)}%`, pageWidth - margin - 10, y + 19, { align: "right" });
      y += 46;

      addHeading("Overview");
      addParagraph(report.narrative);
      addScoreTable();

      ensureSpace(82);
      addHeading("Visual profile");
      const chartY = y;
      addCard(margin, chartY, 82, 72, "Trait profile shape", []);
      addCard(margin + 92, chartY, 82, 72, "Score overview", []);
      doc.addImage(TraitTracker.qs("#resultRadar").toDataURL("image/png", 1), "PNG", margin + 7, chartY + 14, 68, 50);
      doc.addImage(TraitTracker.qs("#comparisonChart").toDataURL("image/png", 1), "PNG", margin + 99, chartY + 14, 68, 50);
      y = chartY + 82;

      ensureSpace(54);
      const listTop = y;
      addCard(margin, listTop, 82, 42, "Strengths", report.strengths.map((item) => `- ${item}`));
      addCard(margin + 92, listTop, 82, 42, "Growth areas", report.growth.map((item) => `- ${item}`));
      y = listTop + 52;

      addHeading("Interpretation notes");
      TraitTracker.traits.forEach((trait) => addParagraph(`${TraitTracker.traitLabels[trait]} (${scores[trait]}%, ${TraitTracker.scoreBand(scores[trait])}): ${traitInterpretations[trait][TraitTracker.scoreBand(scores[trait])]}`));
      addHeading("Responsible use");
      addParagraph("TraitTracker describes patterns in survey responses. It is not a clinical diagnosis or a measure of ability. Results should support reflection rather than make decisions on a person's behalf.");
      addFooter();
      doc.save(`TraitTracker-${TraitTracker.sanitize(user.name || "report").replace(/\s+/g, "-")}.pdf`);
      setButtonMessage(button, '<i class="bi bi-check2-circle me-2" aria-hidden="true"></i>Downloaded');
    } catch {
      setButtonMessage(button, '<i class="bi bi-exclamation-circle me-2" aria-hidden="true"></i>Try again');
    } finally {
      button.disabled = false;
      button.removeAttribute("aria-busy");
    }
  };

  TraitTracker.qs("#downloadReport")?.addEventListener("click", downloadPdf);
  TraitTracker.qs("#shareResults")?.addEventListener("click", async () => {
    const button = TraitTracker.qs("#shareResults");
    const text = `My TraitTracker result: ${TraitTracker.traitLabels[dominant]} is my strongest trait at ${scores[dominant]}%.`;
    const shareData = { title: "TraitTracker Results", text, url: window.location.href };
    try {
      if (navigator.share && navigator.canShare?.(shareData)) {
        await navigator.share(shareData);
        setButtonMessage(button, '<i class="bi bi-check2-circle me-2" aria-hidden="true"></i>Shared');
      }
      else {
        await navigator.clipboard.writeText(`${text} ${window.location.href}`);
        setButtonMessage(button, '<i class="bi bi-check2-circle me-2" aria-hidden="true"></i>Copied');
      }
    } catch (error) {
      if (error.name !== "AbortError") {
        try {
          await navigator.clipboard.writeText(`${text} ${window.location.href}`);
          setButtonMessage(button, '<i class="bi bi-check2-circle me-2" aria-hidden="true"></i>Copied');
        } catch {
          setButtonMessage(button, '<i class="bi bi-exclamation-circle me-2" aria-hidden="true"></i>Copy failed');
        }
      }
    }
  });

  if (new URLSearchParams(window.location.search).get("download") === "1") {
    setTimeout(downloadPdf, 700);
  }

  window.addEventListener("beforeunload", () => {
    [radarChart, barChart, midpointChart, historyChart].forEach((chart) => chart?.destroy());
  });
});
