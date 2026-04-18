import { createApiClient } from "/app/api-client.js";
import {
  escapeHtml,
  formatCurrency,
  formatDateTime,
  formatMetricDelta,
  formatMetricValue,
  formatScoreDelta,
  getDeltaTone,
  getProjectionEntries,
  getStatusPresentation,
  scenarioFormCatalog,
} from "/app/presenters.js";

const apiClient = createApiClient();
const reverseMetricKeys = new Set(["debt_ratio"]);

const state = {
  demoWorkspace: null,
  householdId: "",
  household: null,
  bilan: null,
  actionPlan: null,
  simulations: [],
  selectedSimulation: null,
};

const elements = {
  actionPlan: document.querySelector("#action-plan"),
  bilanInterpretation: document.querySelector("#bilan-interpretation"),
  contextSummary: document.querySelector("#context-summary"),
  dashboardGrid: document.querySelector("#dashboard-grid"),
  globalOverview: document.querySelector("#global-overview"),
  createSimulationButton: document.querySelector("#create-simulation-button"),
  creationHypotheses: document.querySelector("#creation-hypotheses"),
  formFeedback: document.querySelector("#form-feedback"),
  householdIdInput: document.querySelector("#household-id-input"),
  homeScreen: document.querySelector("#home-screen"),
  homeStartButton: document.querySelector("#home-start-button"),
  homeStartSupport: document.querySelector("#home-start-support"),
  scenarioDescription: document.querySelector("#scenario-description"),
  scenarioFields: document.querySelector("#scenario-fields"),
  scenarioKeyInput: document.querySelector("#scenario-key-input"),
  simulationDetail: document.querySelector("#simulation-detail"),
  simulationForm: document.querySelector("#simulation-form"),
  simulationList: document.querySelector("#simulation-list"),
  workspaceForm: document.querySelector("#workspace-form"),
  workspaceStatus: document.querySelector("#workspace-status"),
};

void bootstrap();

async function bootstrap() {
  renderScenarioChoices();
  bindEvents();
  syncPresentationMode();
  await hydrateDemoWorkspace();

  const url = new URL(window.location.href);
  const householdId = url.searchParams.get("householdId");

  if (householdId) {
    elements.householdIdInput.value = householdId;
    await loadWorkspace(householdId, {
      selectedSimulationId: url.searchParams.get("simulationId"),
    });
    return;
  }

  renderScenarioFields(elements.scenarioKeyInput.value);
}

function bindEvents() {
  elements.homeStartButton?.addEventListener("click", async () => {
    if (state.demoWorkspace?.available && state.demoWorkspace.household?.id) {
      elements.householdIdInput.value = state.demoWorkspace.household.id;
      await loadWorkspace(state.demoWorkspace.household.id);
      return;
    }

    elements.householdIdInput.focus();
    elements.householdIdInput.scrollIntoView({ behavior: "smooth", block: "center" });
  });

  elements.workspaceForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const householdId = elements.householdIdInput.value.trim();

    if (!householdId) {
      return;
    }

    await loadWorkspace(householdId);
  });

  elements.scenarioKeyInput.addEventListener("change", () => {
    renderScenarioFields(elements.scenarioKeyInput.value);
  });

  elements.simulationForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    if (!state.householdId) {
      setFeedback("Chargez d'abord un foyer pour creer une simulation.", "error");
      return;
    }

    if (!state.bilan) {
      setFeedback("Un bilan courant est requis avant de lancer une simulation.", "error");
      return;
    }

    try {
      setSimulationFormBusy(true);
      setFeedback("Simulation en cours...", "neutral");
      const payload = buildSimulationPayload(elements.scenarioKeyInput.value);
      const simulation = await apiClient.createSimulation(state.householdId, payload);
      await loadWorkspace(state.householdId, { selectedSimulationId: simulation.id });
      setFeedback("Simulation creee et chargee.", "success");
    } catch (error) {
      setFeedback(error.message, "error");
    } finally {
      setSimulationFormBusy(false);
    }
  });

  elements.simulationList.addEventListener("click", async (event) => {
    const button = event.target.closest("[data-simulation-id]");

    if (!button || !state.householdId) {
      return;
    }

    await selectSimulation(button.dataset.simulationId);
  });
}

async function hydrateDemoWorkspace() {
  try {
    const demoWorkspace = await apiClient.getDemoWorkspace();
    state.demoWorkspace = demoWorkspace?.available ? demoWorkspace : null;
  } catch {
    state.demoWorkspace = null;
  }

  syncDemoEntry();
}

function syncDemoEntry() {
  if (state.demoWorkspace?.available) {
    elements.homeStartButton.textContent = state.demoWorkspace.action?.title ?? "Ouvrir la demo";
    elements.homeStartSupport.textContent =
      state.demoWorkspace.action?.description ??
      "Un foyer de demonstration precharge est disponible sans aucun appel API manuel.";
    setWorkspaceStatus(
      `${state.demoWorkspace.household.label} est pret. Cliquez sur "${elements.homeStartButton.textContent}" pour ouvrir directement le bilan.`,
    );
    return;
  }

  elements.homeStartButton.textContent = "Ouvrir le bilan";
  elements.homeStartSupport.textContent =
    "Si une demonstration est disponible, elle s'ouvre directement. Sinon, chargez un foyer existant.";
}

async function loadWorkspace(householdId, options = {}) {
  const selectedSimulationId = options.selectedSimulationId ?? null;
  state.householdId = householdId;
  setWorkspaceStatus("Chargement du foyer, du bilan et des simulations...");
  updateUrl({ householdId, simulationId: selectedSimulationId });

  try {
    const [household, simulations, bilan] = await Promise.all([
      apiClient.getHousehold(householdId),
      apiClient.listSimulations(householdId),
      fetchLatestBilan(householdId),
    ]);
    const actionPlan = bilan ? await fetchActionPlan(householdId) : null;

    state.household = household;
    state.simulations = simulations;
    state.bilan = bilan;
    state.actionPlan = actionPlan;

    syncPresentationMode();
    renderContextSummary();
    renderSimulationList();
    renderScenarioFields(elements.scenarioKeyInput.value);

    const nextSimulationId = selectedSimulationId ?? simulations[0]?.id ?? null;

    if (nextSimulationId) {
      await selectSimulation(nextSimulationId);
    } else {
      state.selectedSimulation = null;
      renderSimulationDetail();
      updateUrl({ householdId });
    }

    setWorkspaceStatus(
      bilan
        ? `Foyer charge. Synthese disponible et ${simulations.length} simulation(s) enregistree(s).`
        : "Foyer charge, mais aucun bilan courant n'est encore disponible pour afficher la synthese.",
    );
  } catch (error) {
    state.household = null;
    state.bilan = null;
    state.actionPlan = null;
    state.simulations = [];
    state.selectedSimulation = null;
    syncPresentationMode();
    renderContextSummary();
    renderSimulationList();
    renderSimulationDetail();
    setWorkspaceStatus(error.message);
    setFeedback("", "neutral");
  }
}

function syncPresentationMode() {
  const isLoaded = Boolean(state.household);

  if (elements.homeScreen) {
    elements.homeScreen.hidden = isLoaded;
  }

  if (elements.dashboardGrid) {
    elements.dashboardGrid.hidden = !isLoaded;
  }

  document.body.classList.toggle("has-loaded-workspace", isLoaded);
}

async function selectSimulation(simulationId) {
  state.selectedSimulation = await apiClient.getSimulation(state.householdId, simulationId);
  renderSimulationList();
  renderSimulationDetail();
  updateUrl({ householdId: state.householdId, simulationId });
}

async function fetchLatestBilan(householdId) {
  try {
    return await apiClient.getLatestBilan(householdId);
  } catch (error) {
    if (error.message === "No bilan snapshot exists for this household yet.") {
      return null;
    }

    throw error;
  }
}

async function fetchActionPlan(householdId) {
  try {
    return await apiClient.getActionPlan(householdId);
  } catch (error) {
    if (error.message === "Generate a bilan before requesting an action plan.") {
      return null;
    }

    throw error;
  }
}

function renderScenarioChoices() {
  elements.scenarioKeyInput.innerHTML = Object.entries(scenarioFormCatalog)
    .map(
      ([key, scenario]) =>
        `<option value="${escapeHtml(key)}">${escapeHtml(scenario.label)}</option>`,
    )
    .join("");
}

function renderScenarioFields(scenarioKey) {
  const scenario = scenarioFormCatalog[scenarioKey];
  elements.scenarioDescription.textContent = scenario.description;
  elements.creationHypotheses.innerHTML = scenario.visibleAssumptions
    .map((assumption) => `<li>${escapeHtml(assumption)}</li>`)
    .join("");
  elements.scenarioFields.innerHTML = scenario.fields.map(renderField).join("");
  setSimulationFormBusy(false);
}

function renderField(field) {
  const inputId = `field-${field.name}`;
  const helpMarkup = field.help ? `<p class="field-help">${escapeHtml(field.help)}</p>` : "";

  if (field.kind === "select") {
    const optionsMarkup = field.options
      .map(
        (option) =>
          `<option value="${escapeHtml(option.value)}"${option.value === field.defaultValue ? " selected" : ""}>${escapeHtml(option.label)}</option>`,
      )
      .join("");

    return `
      <label class="field">
        <span>${escapeHtml(field.label)}</span>
        <select id="${escapeHtml(inputId)}" name="${escapeHtml(field.name)}"${field.required ? " required" : ""}>
          ${optionsMarkup}
        </select>
        ${helpMarkup}
      </label>
    `;
  }

  return `
    <label class="field">
      <span>${escapeHtml(field.label)}</span>
      <input
        id="${escapeHtml(inputId)}"
        name="${escapeHtml(field.name)}"
        type="number"
        ${field.min ? `min="${escapeHtml(field.min)}"` : ""}
        ${field.step ? `step="${escapeHtml(field.step)}"` : ""}
        ${field.placeholder ? `placeholder="${escapeHtml(field.placeholder)}"` : ""}
        ${field.defaultValue ? `value="${escapeHtml(field.defaultValue)}"` : ""}
        ${field.required ? "required" : ""}
      />
      ${helpMarkup}
    </label>
  `;
}

function buildSimulationPayload(scenarioKey) {
  const scenario = scenarioFormCatalog[scenarioKey];
  const formData = new FormData(elements.simulationForm);
  const inputs = {};

  for (const field of scenario.fields) {
    const rawValue = String(formData.get(field.name) ?? "").trim();

    if (!rawValue) {
      continue;
    }

    if (field.valueType === "number") {
      inputs[field.name] = Number(rawValue);
      continue;
    }

    if (field.valueType === "percent") {
      inputs[field.name] = Number(rawValue) / 100;
      continue;
    }

    inputs[field.name] = rawValue;
  }

  if (
    scenarioKey === "pea_vs_life_insurance" &&
    Number(inputs.initialContribution ?? 0) <= 0 &&
    Number(inputs.monthlyContribution ?? 0) <= 0
  ) {
    throw new Error("Renseignez un versement initial ou un effort mensuel pour ce scenario.");
  }

  const label = String(formData.get("label") ?? "").trim();

  return {
    scenarioKey,
    inputs,
    ...(label ? { label } : {}),
  };
}

function renderContextSummary() {
  if (!state.household) {
    elements.contextSummary.innerHTML = `
      <article class="spotlight-card spotlight-card-empty">
        <p class="section-kicker">Point de depart</p>
        <h3>Chargez un foyer pour afficher la lecture immediate</h3>
        <p class="detail-headline">
          Cette zone met en avant le score global, le positionnement, la projection simple et la
          priorite du moment.
        </p>
        ${renderListBlock("Parcours recommande", [
          "Charger un foyer de reference",
          "Lire la synthese globale en premier",
          "Ouvrir ensuite une simulation seulement si un arbitrage est necessaire",
        ])}
      </article>
    `;
    elements.globalOverview.innerHTML = `
      <div class="empty-state">
        Le score global, le positionnement et la projection apparaitront ici une fois le foyer
        charge.
      </div>
    `;
    elements.bilanInterpretation.innerHTML = `
      <div class="empty-state">
        La lecture detaillee du bilan sera disponible apres chargement du foyer.
      </div>
    `;
    elements.actionPlan.innerHTML = `
      <div class="empty-state">
        Le plan d'action priorise s'affichera ici des qu'un bilan courant pourra etre interprete.
      </div>
    `;
    return;
  }

  const currentProfile = state.household.currentProfileVersion;
  const status = state.bilan
    ? getStatusPresentation(state.bilan.analysis.globalStatus)
    : { label: "Bilan absent", tone: "fragile" };
  const overview = state.bilan
    ? state.bilan.restitution.globalOverview ?? buildLegacyGlobalOverview(state.bilan)
    : null;
  const topAction = state.actionPlan?.topActions?.[0] ?? null;
  const trajectoryComparison = state.actionPlan?.trajectoryComparison ?? null;
  const quickCards = buildExecutiveCards({ overview, topAction });
  const demoNarrative = buildDemoNarrative({ overview, topAction, trajectoryComparison });

  elements.contextSummary.innerHTML = `
    <section class="executive-shell">
      <article class="spotlight-card">
        <div class="meta-line">
          <span class="tag">${escapeHtml(state.household.household.label)}</span>
          <span class="tag">${escapeHtml(
            currentProfile ? `Profil v${currentProfile.versionNo}` : "Profil incomplet",
          )}</span>
          <span class="status-pill is-${escapeHtml(status.tone)}">${escapeHtml(status.label)}</span>
        </div>

        <div class="spotlight-layout">
          <div class="spotlight-score-block">
            <p class="spotlight-label">Score global</p>
            <div class="spotlight-score">${escapeHtml(
              overview ? `${Math.round(overview.globalScore.value)}` : "--",
            )}</div>
            <p class="helper-text">${escapeHtml(
              overview ? "Repere patrimonial sur 100" : "Disponible apres calcul du bilan",
            )}</p>
          </div>

          <div class="spotlight-copy">
            <p class="section-kicker">Positionnement</p>
            <h3>${escapeHtml(overview ? overview.positioning.label : "Bilan absent")}</h3>
            <p class="detail-headline">${escapeHtml(
              overview
                ? overview.positioning.explanation
                : "Le foyer est charge, mais aucun bilan courant n'est disponible pour afficher la synthese patrimoniale.",
            )}</p>
            <p class="helper-text">${escapeHtml(
              overview
                ? overview.globalScore.summary
                : "Generez un bilan pour activer le score global, la projection et le plan d'action.",
            )}</p>
            ${
              demoNarrative
                ? `
                  <article class="demo-highlight-card">
                    <p class="quick-card-eyebrow">En Une Phrase</p>
                    <p class="detail-headline">${escapeHtml(demoNarrative.headline)}</p>
                    <p class="helper-text">${escapeHtml(demoNarrative.support)}</p>
                  </article>
                `
                : ""
            }
          </div>
        </div>
      </article>

      <div class="executive-grid">
        ${quickCards}
      </div>
    </section>
  `;

  renderGlobalOverview();
  renderBilanInterpretation();
  renderActionPlan();
}

function buildDemoNarrative({ overview, topAction, trajectoryComparison }) {
  if (!overview) {
    return null;
  }

  const headlineParts = [
    `Votre position actuelle est ${overview.positioning.label.toLowerCase()}.`,
    topAction ? `La priorite immediate est ${topAction.title.toLowerCase()}.` : null,
  ].filter(Boolean);

  const supportParts = [
    `La projection simple vise ${formatCurrency(overview.projection.wealth.projectedNetWorth)} de patrimoine net a ${overview.projection.horizonYears} ans.`,
  ];

  if (trajectoryComparison?.deltas?.projectedNetWorth > 0) {
    supportParts.push(
      `Appliquer le plan peut ajouter environ ${formatCurrency(trajectoryComparison.deltas.projectedNetWorth)} par rapport a l'inertie.`,
    );
  }

  if (trajectoryComparison?.deltas?.projectedPassiveMonthly > 0) {
    supportParts.push(
      `Le gain projete sur les revenus passifs est d'environ ${formatCurrency(trajectoryComparison.deltas.projectedPassiveMonthly)} par mois.`,
    );
  }

  return {
    headline: headlineParts.join(" "),
    support: supportParts.join(" "),
  };
}

function buildExecutiveCards({ overview, topAction }) {
  const cards = [
    {
      title: "Patrimoine net actuel",
      value: state.bilan ? formatCurrency(state.bilan.summary.keyNumbers.netWorth) : "-",
      note: state.bilan
        ? `Epargne mensuelle ${formatCurrency(state.bilan.summary.keyNumbers.monthlySavingsCapacity)}`
        : "Bilan requis",
      toneClass: "",
    },
    {
      title: overview ? `Projection patrimoine (${overview.projection.horizonYears} ans)` : "Projection patrimoine",
      value: overview ? formatCurrency(overview.projection.wealth.projectedNetWorth) : "-",
      note: overview
        ? `Variation estimee ${formatCurrency(overview.projection.wealth.delta)}`
        : "Projection disponible apres calcul du bilan",
      toneClass: "",
    },
    {
      title: "Revenus passifs projetes",
      value: overview
        ? `${formatCurrency(overview.projection.passiveIncome.projectedMonthly)} / mois`
        : "-",
      note: overview
        ? `Projection simple a ${overview.projection.horizonYears} ans`
        : "Projection disponible apres calcul du bilan",
      toneClass: "",
    },
    {
      title: "Action prioritaire",
      value: topAction ? topAction.title : "Aucune priorite active",
      note: topAction
        ? topAction.why
        : "Le plan d'action priorise apparaitra ici quand le bilan courant sera interprete.",
      toneClass: "is-priority",
      valueClass: "is-text",
    },
  ];

  return cards
    .map(
      (card) => `
        <article class="quick-card ${escapeHtml(card.toneClass ?? "")}">
          <p class="quick-card-eyebrow">${escapeHtml(card.title)}</p>
          <div class="quick-card-value ${escapeHtml(card.valueClass ?? "")}">${escapeHtml(card.value)}</div>
          <p class="summary-card-note">${escapeHtml(card.note)}</p>
        </article>
      `,
    )
    .join("");
}

function renderGlobalOverview() {
  if (!state.household) {
    elements.globalOverview.innerHTML = "";
    return;
  }

  if (!state.bilan) {
    elements.globalOverview.innerHTML = `
      <div class="empty-state">
        Aucun bilan courant n'est disponible. Le score global et la projection s'afficheront ici
        des que le bilan sera calcule.
      </div>
    `;
    return;
  }

  const overview = state.bilan.restitution.globalOverview ?? buildLegacyGlobalOverview(state.bilan);
  const position = overview.positioning;
  const score = overview.globalScore;
  const visibleOpportunities = overview.opportunities.slice(0, 3);
  const componentsMarkup = score.components
    .map(
      (component) => `
        <article class="metric-card">
          <strong>${escapeHtml(component.title)}</strong>
          <div class="metric-card-value">${escapeHtml(`${Math.round(component.value)}/100`)}</div>
          <p class="helper-text">${escapeHtml(component.explanation)}</p>
        </article>
      `,
    )
    .join("");
  const opportunitiesMarkup =
    visibleOpportunities.length > 0
      ? visibleOpportunities
          .map(
            (opportunity) => `
              <article class="opportunity-card">
                <div class="action-card-header">
                  <div>
                    <h4>${escapeHtml(opportunity.title)}</h4>
                    <p class="helper-text">${escapeHtml(opportunity.why)}</p>
                  </div>
                  <span class="tag ${resolvePriorityToneClass(opportunity.priority)}">${escapeHtml(
                    formatPriorityLabel(opportunity.priority),
                  )}</span>
                </div>
                <p class="helper-text"><strong>Potentiel :</strong> ${escapeHtml(opportunity.upside)}</p>
                <p class="helper-text"><strong>Premier pas :</strong> ${escapeHtml(opportunity.firstMove)}</p>
              </article>
            `,
          )
          .join("")
      : '<div class="empty-state">Aucune opportunite prioritaire supplementaire n\'est detectee a ce stade.</div>';

  elements.globalOverview.innerHTML = `
    <section class="overview-shell">
      <header class="detail-header">
        <div class="meta-line">
          <span class="tag">${escapeHtml(`${Math.round(score.value)}/100`)}</span>
          <span class="status-pill is-${escapeHtml(position.tone)}">${escapeHtml(position.label)}</span>
        </div>
        <h3>Score global, positionnement et projection</h3>
        <p class="detail-headline">${escapeHtml(position.explanation)}</p>
        <p class="detail-subtitle">${escapeHtml(score.summary)}</p>
      </header>

      <section class="insight-grid overview-grid">
        <article class="insight-card insight-card-strong">
          <p class="section-kicker">Position actuelle</p>
          <h4>${escapeHtml(position.label)}</h4>
          <p class="helper-text">${escapeHtml(position.why)}</p>
          ${renderListBlock(
            "Lecture rapide",
            [
              `Score global : ${Math.round(score.value)}/100`,
              `Projection de patrimoine : ${formatCurrency(overview.projection.wealth.projectedNetWorth)}`,
              `Projection de revenus passifs : ${formatCurrency(overview.projection.passiveIncome.projectedMonthly)} / mois`,
            ],
          )}
        </article>

        <article class="insight-card recommendation-card">
          <p class="section-kicker">Projection simple</p>
          <h4>${escapeHtml(`Ou cette trajectoire peut vous mener a ${overview.projection.horizonYears} ans`)}</h4>
          <p class="detail-headline">${escapeHtml(overview.projection.summary)}</p>
          <div class="overview-projection-grid">
            <article class="metric-card">
              <strong>Patrimoine net projete</strong>
              <div class="metric-card-value">${escapeHtml(
                formatCurrency(overview.projection.wealth.projectedNetWorth),
              )}</div>
              <p class="helper-text">${escapeHtml(
                `Variation estimee : ${formatCurrency(overview.projection.wealth.delta)}`,
              )}</p>
            </article>
            <article class="metric-card">
              <strong>Revenus passifs projetes</strong>
              <div class="metric-card-value">${escapeHtml(
                `${formatCurrency(overview.projection.passiveIncome.projectedMonthly)} / mois`,
              )}</div>
              <p class="helper-text">${escapeHtml(
                `Variation estimee : ${formatCurrency(overview.projection.passiveIncome.deltaMonthly)} / mois`,
              )}</p>
            </article>
          </div>
        </article>
      </section>

      <section>
        <p class="section-kicker">Composantes du score</p>
        <div class="overview-components-grid">${componentsMarkup}</div>
      </section>

      <section>
        <p class="section-kicker">Opportunites detectees</p>
        <div class="opportunity-grid">${opportunitiesMarkup}</div>
      </section>
    </section>
  `;
}

function renderBilanInterpretation() {
  if (!state.household) {
    elements.bilanInterpretation.innerHTML = "";
    return;
  }

  if (!state.bilan) {
    elements.bilanInterpretation.innerHTML = `
      <div class="empty-state">
        Aucun bilan courant n'est disponible. Generez d'abord un bilan pour obtenir une lecture
        experte de la situation et des priorites.
      </div>
    `;
    return;
  }

  const decisionGuide = state.bilan.restitution.decisionGuide ?? buildLegacyBilanDecisionGuide(state.bilan);
  const recommendedAction = decisionGuide.recommendedActions[0] ?? null;
  const assumptionsMarkup = decisionGuide.pedagogy.assumptionsExplained
    .map(
      (assumption) => `
        <li>
          <strong>${escapeHtml(assumption.title)}</strong><br />
          ${escapeHtml(assumption.explanation)}
        </li>
      `,
    )
    .join("");
  const limitsMarkup = decisionGuide.pedagogy.calculationLimits
    .map((limit) => `<li>${escapeHtml(limit)}</li>`)
    .join("");

  elements.bilanInterpretation.innerHTML = `
    <section class="bilan-guide-shell">
      <header class="detail-header">
        <div class="meta-line">
          <span class="tag">${escapeHtml(
            getStatusPresentation(state.bilan.analysis.globalStatus).label,
          )}</span>
          <span class="tag">${escapeHtml(state.bilan.summary.headline)}</span>
        </div>
        <h3>Pourquoi la situation est lue ainsi</h3>
        <p class="detail-headline">${escapeHtml(decisionGuide.situationReading)}</p>
        <p class="detail-subtitle">${escapeHtml(decisionGuide.globalSynthesis.summary)}</p>
      </header>

      <section class="insight-grid bilan-insight-grid">
        <article class="insight-card insight-card-strong">
          <p class="section-kicker">Synthese globale</p>
          <h4>${escapeHtml(decisionGuide.globalSynthesis.headline)}</h4>
          <p class="helper-text">${escapeHtml(decisionGuide.globalSynthesis.recommendedFocus)}</p>
          ${renderListBlock("Points forts", decisionGuide.strengths.map((item) => item.title))}
          ${renderListBlock("Points faibles", decisionGuide.weaknesses.map((item) => item.title))}
        </article>

        <article class="insight-card recommendation-card">
          <p class="section-kicker">Priorite immediate</p>
          <h4>${escapeHtml(recommendedAction?.title ?? "Continuer le suivi du bilan")}</h4>
          <p class="detail-headline">${escapeHtml(
            recommendedAction?.why ??
              "Aucune alerte majeure n'est remontee. La priorite consiste surtout a maintenir la discipline et a mettre a jour le bilan lors d'un changement important.",
          )}</p>
          ${
            recommendedAction
              ? renderListBlock("Actions conseillees", recommendedAction.steps)
              : renderListBlock("Actions conseillees", decisionGuide.nextSteps)
          }
        </article>
      </section>

      <section class="detail-meta">
        <article class="assumption-box">
          <p class="assumption-title">Points forts priorises</p>
          <ul class="detail-meta-list">${renderDecisionItems(decisionGuide.strengths)}</ul>
        </article>
        <article class="assumption-box">
          <p class="assumption-title">Points faibles priorises</p>
          <ul class="detail-meta-list">${renderDecisionItems(decisionGuide.weaknesses)}</ul>
        </article>
        <article class="assumption-box">
          <p class="assumption-title">Points de vigilance</p>
          <ul class="detail-meta-list">${renderDecisionItems(decisionGuide.watchpoints)}</ul>
        </article>
        <article class="assumption-box">
          <p class="assumption-title">Prochaines actions suggerees</p>
          <ul class="detail-meta-list">
            ${decisionGuide.nextSteps.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}
          </ul>
        </article>
      </section>

      <section class="detail-meta">
        <article class="assumption-box">
          <p class="assumption-title">Recommandations actionnables</p>
          <ul class="detail-meta-list">${renderRecommendedActions(decisionGuide.recommendedActions)}</ul>
        </article>
        <article class="assumption-box">
          <p class="assumption-title">Hypotheses de lecture</p>
          <ul class="detail-meta-list">${assumptionsMarkup}</ul>
        </article>
        <article class="assumption-box">
          <p class="assumption-title">Limites des calculs</p>
          <ul class="detail-meta-list">${limitsMarkup}</ul>
        </article>
      </section>
    </section>
  `;
}

function renderActionPlan() {
  if (!state.household) {
    elements.actionPlan.innerHTML = "";
    return;
  }

  if (!state.actionPlan) {
    elements.actionPlan.innerHTML = `
      <div class="empty-state">
        Le plan d'action sera disponible des qu'un bilan courant pourra etre interprete.
      </div>
    `;
    return;
  }

  const trajectoryComparisonMarkup = renderTrajectoryComparison(
    state.actionPlan.trajectoryComparison,
  );
  const topActionsMarkup = state.actionPlan.topActions
    .map(
      (action) => `
        <article class="action-card action-card-top">
          <div class="action-card-header">
            <div>
              <p class="section-kicker">Priorite ${escapeHtml(String(action.rank))}</p>
              <h4>${escapeHtml(action.title)}</h4>
            </div>
            <span class="tag ${resolvePriorityToneClass(action.priority)}">${escapeHtml(
              formatPriorityLabel(action.priority),
            )}</span>
          </div>
          <p class="helper-text">${escapeHtml(action.why)}</p>
          <p class="helper-text">${escapeHtml(action.priorityReason)}</p>
        </article>
      `,
    )
    .join("");
  const sectionsMarkup = state.actionPlan.sections.map(renderActionPlanSection).join("");
  const limitsMarkup = state.actionPlan.pedagogy.limits
    .map((limit) => `<li>${escapeHtml(limit)}</li>`)
    .join("");

  elements.actionPlan.innerHTML = `
    <section class="action-plan-shell">
      <header class="detail-header">
        <div class="meta-line">
          <span class="tag">${escapeHtml(
            `${state.actionPlan.summary.totalActions} action(s)`,
          )}</span>
          <span class="tag">${escapeHtml(
            `${state.actionPlan.summary.simulationsUsedCount} simulation(s) mobilisee(s)`,
          )}</span>
        </div>
        <p class="section-kicker">Execution</p>
        <h3>Ce qu'il faut faire maintenant</h3>
        <p class="detail-headline">${escapeHtml(state.actionPlan.summary.headline)}</p>
        <p class="detail-subtitle">${escapeHtml(state.actionPlan.summary.whyNow)}</p>
        <p class="helper-text">${escapeHtml(state.actionPlan.summary.strategy)}</p>
      </header>

      ${trajectoryComparisonMarkup}

      <section class="action-top-grid">
        ${topActionsMarkup || '<div class="empty-state">Aucune action prioritaire a afficher.</div>'}
      </section>

      <section class="plan-grid">
        ${sectionsMarkup}
      </section>

      <section class="detail-meta">
        <article class="assumption-box">
          <p class="assumption-title">Regles de priorisation</p>
          <ul class="detail-meta-list">
            ${state.actionPlan.pedagogy.prioritizationRules
              .map((rule) => `<li>${escapeHtml(rule)}</li>`)
              .join("")}
          </ul>
        </article>
        <article class="assumption-box">
          <p class="assumption-title">Limites de cette v1</p>
          <ul class="detail-meta-list">${limitsMarkup}</ul>
        </article>
      </section>
    </section>
  `;
}

function renderTrajectoryComparison(trajectoryComparison) {
  if (!trajectoryComparison) {
    return "";
  }

  const trajectoriesMarkup = trajectoryComparison.trajectories
    .map((trajectory) => renderTrajectoryCard(trajectory))
    .join("");
  const deltaCards = [
    {
      title: "Patrimoine net supplementaire",
      value: formatCurrency(trajectoryComparison.deltas.projectedNetWorth),
      note: "Ecart projete entre la trajectoire inertielle et la trajectoire avec action.",
      tone: getSignedTone(trajectoryComparison.deltas.projectedNetWorth),
    },
    {
      title: "Revenus passifs supplementaires",
      value: `${formatCurrency(trajectoryComparison.deltas.projectedPassiveMonthly)} / mois`,
      note: "Gain mensuel projete sur les revenus passifs.",
      tone: getSignedTone(trajectoryComparison.deltas.projectedPassiveMonthly),
    },
    {
      title: "Score global projete",
      value: formatSignedValue(trajectoryComparison.deltas.projectedScore, "point"),
      note: "Progression attendue du repere global utilisateur.",
      tone: getSignedTone(trajectoryComparison.deltas.projectedScore),
    },
    {
      title: "Marge mensuelle structuree",
      value: `${formatCurrency(trajectoryComparison.deltas.monthlyContributionUsed)} / mois`,
      note: "Part supplementaire de marge transformee en progression utile.",
      tone: getSignedTone(trajectoryComparison.deltas.monthlyContributionUsed),
    },
  ];
  const deltaMarkup = deltaCards
    .map(
      (card) => `
        <article class="metric-card trajectory-delta-card">
          <strong>${escapeHtml(card.title)}</strong>
          <div class="metric-card-value delta-${escapeHtml(card.tone)}">${escapeHtml(card.value)}</div>
          <p class="helper-text">${escapeHtml(card.note)}</p>
        </article>
      `,
    )
    .join("");
  const assumptionsMarkup = `
    <article class="assumption-box">
      <p class="assumption-title">Hypotheses si rien ne change</p>
      <ul class="detail-meta-list">
        ${trajectoryComparison.assumptions.inertia
          .map((assumption) => `<li>${escapeHtml(assumption)}</li>`)
          .join("")}
      </ul>
    </article>
    <article class="assumption-box">
      <p class="assumption-title">Hypotheses si le plan est applique</p>
      <ul class="detail-meta-list">
        ${trajectoryComparison.assumptions.action
          .map((assumption) => `<li>${escapeHtml(assumption)}</li>`)
          .join("")}
      </ul>
    </article>
  `;

  return `
    <section class="trajectory-shell">
      <header class="trajectory-header">
        <div class="meta-line">
          <span class="tag">${escapeHtml(`${trajectoryComparison.horizonYears} ans`)}</span>
          <span class="tag">Projection guidee</span>
        </div>
        <p class="section-kicker">Valeur du passage a l'action</p>
        <h4>Si rien ne change vs si le plan est applique</h4>
        <p class="detail-headline">${escapeHtml(trajectoryComparison.summary)}</p>
      </header>

      <section class="trajectory-grid">
        ${trajectoriesMarkup}
      </section>

      <section>
        <p class="section-kicker">Ecart entre les deux trajectoires</p>
        <div class="trajectory-delta-grid">
          ${deltaMarkup}
        </div>
      </section>

      <section class="detail-meta">
        ${assumptionsMarkup}
      </section>
    </section>
  `;
}

function renderTrajectoryCard(trajectory) {
  const scoreTone = getSignedTone(trajectory.projectedScore - (state.bilan?.restitution?.globalOverview?.globalScore?.value ?? 0));

  return `
    <article class="trajectory-card ${trajectory.key === "action" ? "trajectory-card-action" : ""}">
      <div class="action-card-header">
        <div>
          <p class="section-kicker">${escapeHtml(trajectory.label)}</p>
          <h4>${escapeHtml(trajectory.assumptionsLabel)}</h4>
        </div>
        <span class="tag ${trajectory.key === "action" ? "is-success" : ""}">${escapeHtml(
          trajectory.key === "action" ? "Trajectoire recommandee" : "Trajectoire inertielle",
        )}</span>
      </div>

      <div class="trajectory-metric-grid">
        <article class="metric-card">
          <strong>Patrimoine net projete</strong>
          <div class="metric-card-value">${escapeHtml(formatCurrency(trajectory.wealth.projectedNetWorth))}</div>
          <p class="helper-text">${escapeHtml(`Variation : ${formatCurrency(trajectory.wealth.delta)}`)}</p>
        </article>
        <article class="metric-card">
          <strong>Revenus passifs projetes</strong>
          <div class="metric-card-value">${escapeHtml(
            `${formatCurrency(trajectory.passiveIncome.projectedMonthly)} / mois`,
          )}</div>
          <p class="helper-text">${escapeHtml(
            `Projection annuelle : ${formatCurrency(trajectory.passiveIncome.projectedAnnual)}`,
          )}</p>
        </article>
        <article class="metric-card">
          <strong>Score global projete</strong>
          <div class="metric-card-value delta-${escapeHtml(scoreTone)}">${escapeHtml(
            `${Math.round(trajectory.projectedScore * 10) / 10}/100`,
          )}</div>
          <p class="helper-text">${escapeHtml(
            `Marge structuree : ${formatCurrency(trajectory.monthlyContributionUsed)} / mois`,
          )}</p>
        </article>
      </div>

      <div class="tag-line">
        <span class="tag">${escapeHtml(
          `Croissance projetee ${(trajectory.annualGrowthRate * 100).toFixed(1)} % / an`,
        )}</span>
        <span class="tag">${escapeHtml(
          `Rendement passif ${(trajectory.passiveYieldRate * 100).toFixed(1)} % / an`,
        )}</span>
      </div>
    </article>
  `;
}

function renderActionPlanSection(section) {
  const actionsMarkup =
    section.actions.length > 0
      ? section.actions.map(renderActionCard).join("")
      : '<div class="empty-state">Aucune action prioritaire n\'est remontee sur cet horizon.</div>';

  return `
    <article class="plan-column">
      <div class="plan-column-header">
        <p class="section-kicker">${escapeHtml(section.title)}</p>
        <h4>${escapeHtml(section.horizonLabel)}</h4>
        <p class="helper-text">${escapeHtml(section.objective)}</p>
      </div>
      <div class="plan-column-actions">
        ${actionsMarkup}
      </div>
    </article>
  `;
}

function getSignedTone(value) {
  if (value > 0) {
    return "positive";
  }

  if (value < 0) {
    return "negative";
  }

  return "neutral";
}

function formatSignedValue(value, unitLabel) {
  const rounded = Math.round(Number(value) * 10) / 10;
  const prefix = rounded > 0 ? "+" : "";
  const suffix = Math.abs(rounded) > 1 ? "s" : "";

  return `${prefix}${rounded.toLocaleString("fr-FR")} ${unitLabel}${suffix}`;
}

function renderActionCard(action) {
  const steps = normalizeListItems(action.steps);
  const watchpoints = normalizeListItems(action.watchpoints);

  return `
    <article class="action-card">
      <div class="action-card-header">
        <div>
          <h5>${escapeHtml(action.title)}</h5>
          <p class="helper-text">${escapeHtml(action.sourceLabel)}</p>
        </div>
        <span class="tag ${resolvePriorityToneClass(action.priority)}">${escapeHtml(
          formatPriorityLabel(action.priority),
        )}</span>
      </div>

      <div class="meta-line">
        <span class="tag">${escapeHtml(action.categoryLabel)}</span>
        <span class="tag">${escapeHtml(`Impact ${formatLevelLabel(action.impact)}`)}</span>
        <span class="tag">${escapeHtml(`Urgence ${formatLevelLabel(action.urgency)}`)}</span>
        <span class="tag">${escapeHtml(`Faisabilite ${formatLevelLabel(action.feasibility)}`)}</span>
      </div>

      <p class="helper-text">${escapeHtml(action.why)}</p>
      <p class="helper-text"><strong>Effet attendu :</strong> ${escapeHtml(action.expectedOutcome)}</p>
      <p class="helper-text">${escapeHtml(action.priorityReason)}</p>
      ${renderListBlock("Etapes concretes", steps)}
      ${watchpoints.length > 0 ? renderListBlock("Points de vigilance", watchpoints) : ""}
    </article>
  `;
}

function renderSimulationList() {
  if (!state.householdId) {
    elements.simulationList.innerHTML =
      '<div class="empty-state">Aucune simulation a afficher tant qu\'un foyer n\'est pas charge.</div>';
    return;
  }

  if (state.simulations.length === 0) {
    elements.simulationList.innerHTML =
      '<div class="empty-state">Aucune simulation enregistree pour ce foyer. Vous pouvez en lancer une depuis le formulaire ci-dessus.</div>';
    return;
  }

  elements.simulationList.innerHTML = state.simulations
    .map((simulation) => {
      const isSelected = simulation.id === state.selectedSimulation?.id;

      return `
        <article class="simulation-item${isSelected ? " is-selected" : ""}">
          <div class="simulation-item-header">
            <div>
              <h3 class="simulation-item-title">${escapeHtml(simulation.label)}</h3>
              <div class="meta-line">
                <span class="tag">${escapeHtml(resolveScenarioLabel(simulation.scenarioKey))}</span>
                ${
                  simulation.summary.recommendedOptionLabel
                    ? `<span class="tag">${escapeHtml(`Reco : ${simulation.summary.recommendedOptionLabel}`)}</span>`
                    : ""
                }
                <span class="tag">${escapeHtml(formatDateTime(simulation.createdAt))}</span>
              </div>
            </div>
            <button type="button" class="button button-secondary" data-simulation-id="${escapeHtml(
              simulation.id,
            )}">
              Ouvrir
            </button>
          </div>
          <p class="helper-text">${escapeHtml(simulation.summary.headline)}</p>
          <p class="helper-text">${escapeHtml(simulation.summary.decisionHint)}</p>
        </article>
      `;
    })
    .join("");
}

function renderSimulationDetail() {
  if (!state.selectedSimulation) {
    elements.simulationDetail.innerHTML =
      '<div class="empty-state">Selectionnez une simulation pour afficher un comparatif simple, lisible et exploitable.</div>';
    return;
  }

  const simulation = state.selectedSimulation;
  const decisionGuide = simulation.result.decisionGuide ?? buildLegacyDecisionGuide(simulation);
  const pedagogy = simulation.result.pedagogy ?? buildLegacyPedagogy(simulation);
  const optionsMarkup = simulation.result.options.map(renderOptionCard).join("");
  const assumptionsMarkup = pedagogy.assumptionsExplained
    .map(
      (assumption) => `
        <li>
          <strong>${escapeHtml(assumption.title)}</strong><br />
          ${escapeHtml(assumption.explanation)}
        </li>
      `,
    )
    .join("");
  const limitsMarkup = pedagogy.calculationLimits
    .map((limit) => `<li>${escapeHtml(limit)}</li>`)
    .join("");

  elements.simulationDetail.innerHTML = `
    <header class="detail-header">
      <div class="meta-line">
        <span class="tag">${escapeHtml(resolveScenarioLabel(simulation.scenarioKey))}</span>
        <span class="tag">${escapeHtml(formatDateTime(simulation.createdAt))}</span>
      </div>
      <h3>${escapeHtml(simulation.label)}</h3>
      <p class="detail-headline">${escapeHtml(simulation.summary.headline)}</p>
      <p class="detail-subtitle">${escapeHtml(simulation.summary.decisionHint)}</p>
    </header>

    <section class="insight-grid">
      <article class="insight-card insight-card-strong">
        <p class="section-kicker">Lecture experte</p>
        <h4>Ce que cela signifie pour vous</h4>
        <p class="helper-text">${escapeHtml(pedagogy.whatThisSimulationMeasures)}</p>
        <p class="detail-headline">${escapeHtml(decisionGuide.meaning)}</p>
        <p class="detail-subtitle">${escapeHtml(pedagogy.howToRead)}</p>
      </article>

      <article class="insight-card recommendation-card">
        <p class="section-kicker">Option recommandee</p>
        <h4>${escapeHtml(decisionGuide.recommendedOption.label)}</h4>
        <p class="detail-headline">${escapeHtml(decisionGuide.recommendedOption.why)}</p>
        ${renderListBlock("Pour quel profil", decisionGuide.recommendedOption.bestFor)}
        ${renderListBlock("Moins adaptee si", decisionGuide.recommendedOption.lessSuitableFor)}
        ${renderListBlock("Points de vigilance", decisionGuide.recommendedOption.watchpoints)}
        ${renderListBlock("Que faire maintenant", decisionGuide.recommendedOption.nextSteps)}
      </article>
    </section>

    <section class="detail-meta">
      <article class="assumption-box">
        <p class="assumption-title">Hypotheses expliquees</p>
        <ul class="detail-meta-list">${assumptionsMarkup}</ul>
      </article>
      <article class="assumption-box">
        <p class="assumption-title">Entrees utilisees</p>
        <ul class="detail-meta-list">${renderInputsList(simulation.inputs)}</ul>
      </article>
      <article class="assumption-box">
        <p class="assumption-title">Limites de calcul</p>
        <ul class="detail-meta-list">${limitsMarkup}</ul>
      </article>
    </section>

    <section class="option-grid">${optionsMarkup}</section>
  `;
}

function renderOptionCard(option) {
  const status = getStatusPresentation(option.bilan.analysis.globalStatus);
  const interpretation = option.interpretation ?? buildLegacyOptionInterpretation(option);
  const metricRows = option.comparison.metrics
    .map((metric) => {
      const tone = getDeltaTone(metric.delta, reverseMetricKeys.has(metric.key));

      return `
        <tr>
          <td>${escapeHtml(metric.label)}</td>
          <td>${escapeHtml(formatMetricValue({ value: metric.before, unit: metric.unit }))}</td>
          <td>${escapeHtml(formatMetricValue({ value: metric.after, unit: metric.unit }))}</td>
          <td class="delta-${tone}">${escapeHtml(formatMetricDelta(metric))}</td>
        </tr>
      `;
    })
    .join("");

  const scoreCards = option.comparison.scores
    .map((score) => {
      const tone = getDeltaTone(score.delta);

      return `
        <article class="score-card">
          <strong>${escapeHtml(score.label)}</strong>
          <div class="score-card-value">${escapeHtml(`${score.after}/100`)}</div>
          <p class="helper-text">${escapeHtml(`Avant ${score.before}/100 -> ${score.after}/100`)}</p>
          <p class="helper-text delta-${tone}">${escapeHtml(formatScoreDelta(score))}</p>
        </article>
      `;
    })
    .join("");

  const projectionCards = getProjectionEntries(option.projections ?? {})
    .map(
      (entry) => `
        <article class="metric-card">
          <strong>${escapeHtml(entry.label)}</strong>
          <div class="metric-card-value">${escapeHtml(entry.value)}</div>
        </article>
      `,
    )
    .join("");

  const recommendationImpact = option.comparison.recommendationImpact;
  const actions = option.bilan.restitution.priorityActions ?? [];

  return `
    <article class="option-card">
      <div class="option-card-header">
        <div>
          <h4 class="option-card-title">${escapeHtml(option.label)}</h4>
          <p class="helper-text">${escapeHtml(interpretation.meaning)}</p>
        </div>
        <span class="status-pill is-${escapeHtml(status.tone)}">${escapeHtml(status.label)}</span>
      </div>

      <section>
        <p class="option-section-title">Quand cette option est pertinente</p>
        <div class="impact-grid">
          ${renderNarrativeCard("A privilegier si", interpretation.preferableWhen, "success")}
          ${renderNarrativeCard("Avantages", interpretation.advantages, "success")}
          ${renderNarrativeCard("Inconvenients", interpretation.drawbacks, "warning")}
          ${renderNarrativeCard("Risques", interpretation.risks, "danger")}
        </div>
      </section>

      ${
        projectionCards
          ? `<section><p class="option-section-title">Projection simple</p><div class="option-grid-mini">${projectionCards}</div></section>`
          : ""
      }

      <section>
        <p class="option-section-title">Impact sur les metriques</p>
        <table class="comparison-table">
          <thead>
            <tr>
              <th>Metrique</th>
              <th>Avant</th>
              <th>Apres</th>
              <th>Delta</th>
            </tr>
          </thead>
          <tbody>${metricRows}</tbody>
        </table>
      </section>

      <section>
        <p class="option-section-title">Impact sur les scores</p>
        <div class="score-grid">${scoreCards}</div>
      </section>

      <section>
        <p class="option-section-title">Impact sur les recommandations</p>
        <div class="impact-grid">
          ${renderImpactCard("Ajoutees", recommendationImpact.added, "success")}
          ${renderImpactCard("Retirees", recommendationImpact.removed, "danger")}
          ${renderImpactCard("Maintenues", recommendationImpact.kept, "warning")}
        </div>
      </section>

      <section>
        <p class="option-section-title">Actions prioritaires apres simulation</p>
        ${
          actions.length > 0
            ? `<div class="tag-line">${actions
                .map(
                  (action) =>
                    `<span class="tag">${escapeHtml(`${action.title} (${action.priority})`)}</span>`,
                )
                .join("")}</div>`
            : '<div class="empty-state">Aucune action prioritaire supplementaire n\'est remontee.</div>'
        }
      </section>
    </article>
  `;
}

function buildLegacyOptionInterpretation(option) {
  return {
    meaning:
      "Cette option a ete calculee avant la couche d'interpretation experte. Lisez les metriques, scores et recommandations pour la comprendre.",
    preferableWhen: ["vous voulez surtout analyser les deltas chiffres"],
    advantages: ["les calculs de base restent disponibles et comparables"],
    drawbacks: ["l'explication metier detaillee n'etait pas encore stockee"],
    risks: ["regenerer la simulation reste preferable avant une decision importante"],
  };
}

function renderNarrativeCard(title, items, toneClass) {
  return `
    <article class="impact-card">
      <strong>${escapeHtml(title)}</strong>
      <ul class="impact-list">
        ${items.map((item) => `<li><span class="tag is-${toneClass}">${escapeHtml(item)}</span></li>`).join("")}
      </ul>
    </article>
  `;
}

function renderImpactCard(title, items, toneClass) {
  if (items.length === 0) {
    return `
      <article class="impact-card">
        <strong>${escapeHtml(title)}</strong>
        <p class="helper-text">Aucun changement.</p>
      </article>
    `;
  }

  return `
    <article class="impact-card">
      <strong>${escapeHtml(title)}</strong>
      <ul class="impact-list">
        ${items
          .map(
            (item) =>
              `<li><span class="tag is-${toneClass}">${escapeHtml(item.title)}</span></li>`,
          )
          .join("")}
      </ul>
    </article>
  `;
}

function buildLegacyDecisionGuide(simulation) {
  const firstOption = simulation.result.options[0];

  return {
    meaning:
      "Cette simulation a ete generee avant la restitution experte. Le moteur de calcul reste valable, mais l'interpretation est simplifiee.",
    recommendedOption: {
      key: firstOption?.key ?? "unknown",
      label: firstOption?.label ?? "Option disponible",
      why: simulation.summary.decisionHint,
      bestFor: ["relire surtout les deltas de metriques avant de decider"],
      lessSuitableFor: ["une decision definitive sans verifier les limites de calcul"],
      watchpoints: ["regenerer la simulation pour obtenir la nouvelle lecture metier complete"],
      nextSteps: ["relancer la simulation avec la version actuelle du moteur"],
    },
  };
}

function buildLegacyPedagogy(simulation) {
  return {
    whatThisSimulationMeasures: "Une comparaison simple a partir du bilan courant disponible au moment du calcul.",
    howToRead:
      "Utilisez d'abord les deltas de metriques et les recommandations avant de prendre une decision.",
    assumptionsExplained: simulation.assumptions.map((assumption, index) => ({
      title: `Hypothese ${index + 1}`,
      explanation: assumption,
    })),
    calculationLimits: [
      "Cette simulation a ete calculee avant la restitution experte enrichie.",
      "Regenerer la simulation permet d'obtenir une lecture metier plus complete et plus pedagogique.",
    ],
  };
}

function buildLegacyBilanDecisionGuide(bilan) {
  return {
    situationReading:
      "Ce bilan a ete genere avant la couche d'interpretation experte du bilan global. Les indicateurs restent utilisables, mais la lecture metier detaillee est simplifiee.",
    globalSynthesis: {
      headline: bilan.summary.headline,
      summary:
        "Relisez d'abord les cartes du bilan, les alertes et les recommandations avant de prendre une decision patrimoniale.",
      recommendedFocus:
        "Priorite de travail : regenerer le bilan pour obtenir la restitution metier enrichie actuelle.",
    },
    strengths: bilan.analysis.strengths.map((item) => ({
      key: item.key,
      title: item.title,
      why: item.explanation,
      priority: item.severity ?? "medium",
    })),
    weaknesses: bilan.analysis.watchpoints.map((item) => ({
      key: item.key,
      title: item.title,
      why: item.explanation,
      priority: item.severity ?? "medium",
    })),
    recommendedActions: (bilan.recommendations ?? []).slice(0, 3).map((recommendation) => ({
      key: recommendation.key,
      title: recommendation.title,
      why: recommendation.rationale,
      priority: recommendation.priority,
      steps: normalizeListItems(recommendation.actions ?? []),
      expectedBenefit: "Rendre la situation plus lisible et plus pilotable.",
    })),
    watchpoints: bilan.analysis.watchpoints.map((item) => ({
      key: item.key,
      title: item.title,
      why: item.explanation,
      priority: item.severity ?? "medium",
    })),
    nextSteps: [
      "Regenerer le bilan avec la version actuelle du moteur.",
      "Verifier les recommandations deja actives avant de lancer une simulation.",
    ],
    pedagogy: {
      assumptionsExplained: (bilan.analysis.assumptions ?? []).map((assumption, index) => ({
        title: `Hypothese ${index + 1}`,
        explanation: assumption,
      })),
      calculationLimits: [
        "Ce bilan a ete genere avant la restitution expert enrichie du bilan global.",
        "Une regeneration du bilan permet d'obtenir la nouvelle lecture priorisee.",
      ],
    },
  };
}

function buildLegacyGlobalOverview(bilan) {
  return {
    globalScore: {
      value: 50,
      summary:
        "Ce bilan a ete genere avant la synthese patrimoniale globale enrichie. Le score affiche ici est neutre et purement transitoire.",
      components: [
        {
          title: "Budget et marge de manoeuvre",
          value: 50,
          explanation: "Regenerer le bilan pour obtenir la decomposition detaillee.",
        },
      ],
    },
    positioning: {
      label: bilan.analysis.globalStatus === "fragile" ? "A stabiliser" : "En consolidation",
      tone: bilan.analysis.globalStatus === "fragile" ? "fragile" : "consolider",
      explanation:
        "La synthese patrimoniale globale complete n'etait pas encore stockee pour ce snapshot.",
      why: "Une regeneration du bilan permettra d'obtenir le nouveau positionnement detaille.",
    },
    projection: {
      summary:
        "La projection globale n'etait pas encore calculee sur cette version du bilan. Regenerer le bilan pour activer cette lecture.",
      wealth: {
        projectedNetWorth: bilan.summary.keyNumbers.netWorth,
        delta: 0,
      },
      passiveIncome: {
        projectedMonthly: 0,
        deltaMonthly: 0,
      },
    },
    opportunities: [],
  };
}

function renderListBlock(title, items) {
  const normalizedItems = normalizeListItems(items);
  const safeItems = normalizedItems.length > 0 ? normalizedItems : ["Aucun point particulier a ce stade."];

  return `
    <div class="list-block">
      <p class="list-block-title">${escapeHtml(title)}</p>
      <ul class="detail-meta-list">
        ${safeItems.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}
      </ul>
    </div>
  `;
}

function renderDecisionItems(items) {
  if (items.length === 0) {
    return "<li>Aucun point particulier a ce stade.</li>";
  }

  return items
    .map(
      (item) =>
        `<li><strong>${escapeHtml(item.title)}</strong><br />${escapeHtml(item.why)}</li>`,
    )
    .join("");
}

function renderRecommendedActions(actions) {
  if (actions.length === 0) {
    return "<li>Aucune action specifique n'est remontee a ce stade.</li>";
  }

  return actions
    .map(
      (action) => `
        <li>
          <strong>${escapeHtml(action.title)}</strong><br />
          ${escapeHtml(action.why)}<br />
          <span class="helper-text">${escapeHtml(action.expectedBenefit)}</span>
        </li>
      `,
    )
    .join("");
}

function normalizeListItems(items) {
  return (items ?? [])
    .map((item) => {
      if (typeof item === "string") {
        return item;
      }

      if (item && typeof item === "object") {
        if (typeof item.label === "string") {
          return item.label;
        }

        if (typeof item.title === "string") {
          return item.title;
        }
      }

      return null;
    })
    .filter(Boolean);
}

function resolvePriorityToneClass(priority) {
  switch (priority) {
    case "high":
      return "is-danger";
    case "medium":
      return "is-warning";
    default:
      return "is-success";
  }
}

function formatPriorityLabel(priority) {
  switch (priority) {
    case "high":
      return "Priorite haute";
    case "medium":
      return "Priorite moyenne";
    default:
      return "Priorite basse";
  }
}

function formatLevelLabel(level) {
  switch (level) {
    case "high":
      return "fort";
    case "medium":
      return "moyen";
    default:
      return "limite";
  }
}

function renderInputsList(inputs) {
  return Object.entries(inputs)
    .map(([key, value]) => `<li>${escapeHtml(humanizeInput(key, value))}</li>`)
    .join("");
}

function humanizeInput(key, value) {
  if (String(key).toLowerCase().includes("return")) {
    return `${humanizeKey(key)} : ${(Number(value) * 100).toFixed(1)} %`;
  }

  if (String(key).toLowerCase().includes("year")) {
    return `${humanizeKey(key)} : ${value} ans`;
  }

  if (typeof value === "number") {
    return `${humanizeKey(key)} : ${formatCurrency(value)}`;
  }

  return `${humanizeKey(key)} : ${value}`;
}

function humanizeKey(value) {
  return String(value)
    .replaceAll("_", " ")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/^./, (letter) => letter.toUpperCase());
}

function setWorkspaceStatus(message) {
  elements.workspaceStatus.textContent = message;
}

function setFeedback(message, tone) {
  elements.formFeedback.textContent = message;
  elements.formFeedback.className = "feedback-line";

  if (tone === "error") {
    elements.formFeedback.classList.add("is-error");
  }

  if (tone === "success") {
    elements.formFeedback.classList.add("is-success");
  }
}

function setSimulationFormBusy(isBusy) {
  elements.createSimulationButton.disabled = isBusy || !state.bilan;
}

function resolveScenarioLabel(scenarioKey) {
  return scenarioFormCatalog[scenarioKey]?.label ?? scenarioKey;
}

function updateUrl({ householdId, simulationId = null }) {
  const url = new URL(window.location.href);

  if (householdId) {
    url.searchParams.set("householdId", householdId);
  } else {
    url.searchParams.delete("householdId");
  }

  if (simulationId) {
    url.searchParams.set("simulationId", simulationId);
  } else {
    url.searchParams.delete("simulationId");
  }

  window.history.replaceState({}, "", url);
}
