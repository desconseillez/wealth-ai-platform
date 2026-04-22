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
const ONBOARDING_STORAGE_KEY = "wealth-onboarding-draft-v1";
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const wizardSteps = [
  {
    key: "personal",
    title: "Situation personnelle",
    description:
      "Nous commencons par votre cadre de vie. Cela permet d'interpreter correctement votre budget, votre niveau de securite et vos objectifs.",
    helperTitle: "Le cadre general de votre foyer",
    helperWhy:
      "Ces informations servent a contextualiser le bilan : taille du foyer, logement, situation familiale et base de reference du profil.",
    fields: [
      createWizardField("ownerEmail", {
        path: "ownerEmail",
        label: "Email de contact",
        kind: "email",
        required: true,
        placeholder: "vous@example.com",
        help: {
          meaning: "L'email rattache le bilan a votre foyer et permet d'identifier le profil cree.",
          why: "Il est utilise pour creer le foyer et garder une trace claire du profil saisi.",
          example: "Exemple : claire.martin@example.com",
        },
      }),
      createWizardField("householdLabel", {
        path: "householdLabel",
        label: "Nom du foyer",
        kind: "text",
        placeholder: "Foyer Martin",
        help: {
          meaning: "C'est le libelle visible sur votre bilan.",
          why: "Cela rend vos bilans plus lisibles si vous en creez plusieurs.",
          example: "Exemple : Foyer Martin ou Profil personnel",
        },
      }),
      createWizardField("household.maritalStatus", {
        path: "household.maritalStatus",
        label: "Situation familiale",
        kind: "select",
        options: [
          { value: "single", label: "Celibataire" },
          { value: "married", label: "Marie" },
          { value: "civil_union", label: "Pacs" },
          { value: "divorced", label: "Divorce" },
          { value: "widowed", label: "Veuf ou veuve" },
        ],
        help: {
          meaning: "Votre situation familiale actuelle.",
          why: "Elle influence la lecture des charges, des objectifs et du niveau de protection du foyer.",
          example: "Exemple : Pacs avec un enfant a charge",
        },
      }),
      createWizardField("household.adultsCount", {
        path: "household.adultsCount",
        label: "Nombre d'adultes dans le foyer",
        kind: "number",
        min: 1,
        step: 1,
        help: {
          meaning: "Le nombre de personnes adultes vivant sur le meme budget principal.",
          why: "Cela sert notamment a lire le reste a vivre et la structure globale du foyer.",
          example: "Exemple : 2 pour un couple",
        },
      }),
      createWizardField("household.dependentsCount", {
        path: "household.dependentsCount",
        label: "Nombre d'enfants ou personnes a charge",
        kind: "number",
        min: 0,
        step: 1,
        help: {
          meaning: "Le nombre de personnes financiere­ment a votre charge.",
          why: "Cela aide a contextualiser le budget, les objectifs d'epargne et le niveau de confort du foyer.",
          example: "Exemple : 2 enfants a charge",
        },
      }),
      createWizardField("household.housingStatus", {
        path: "household.housingStatus",
        label: "Statut de logement",
        kind: "select",
        options: [
          { value: "tenant", label: "Locataire" },
          { value: "owner", label: "Proprietaire" },
          { value: "free_lodging", label: "Heberge gratuitement" },
        ],
        help: {
          meaning: "Votre situation de logement actuelle.",
          why: "Elle aide a comprendre vos charges fixes et votre structure patrimoniale.",
          example: "Exemple : Proprietaire avec credit en cours",
        },
      }),
      createWizardField("household.taxResidency", {
        path: "household.taxResidency",
        label: "Pays de residence fiscale",
        kind: "text",
        placeholder: "FR",
        help: {
          meaning: "Le pays dans lequel vous etes fiscalement resident.",
          why: "Le moteur MVP est pense pour la France, mais cette information pose le cadre du profil.",
          example: "Exemple : FR",
        },
      }),
    ],
  },
  {
    key: "professional",
    title: "Situation professionnelle",
    description:
      "Nous qualifions ici la source principale de vos revenus et leur niveau de stabilite.",
    helperTitle: "La solidite de vos revenus",
    helperWhy:
      "Cette etape aide a distinguer un budget robuste d'une situation plus variable ou transitoire.",
    fields: [
      createWizardField("employment.primaryStatus", {
        path: "employment.primaryStatus",
        label: "Statut professionnel principal",
        kind: "select",
        options: [
          { value: "employee", label: "Salarie" },
          { value: "self_employed", label: "Independant" },
          { value: "retired", label: "Retraite" },
          { value: "mixed", label: "Mixte" },
          { value: "other", label: "Autre" },
        ],
        help: {
          meaning: "La categorie qui decrit le mieux votre activite principale.",
          why: "Cela influence la lecture de la stabilite des revenus et la prudence des recommandations.",
          example: "Exemple : Salarie avec revenus reguliers",
        },
      }),
      createWizardField("employment.incomeStability", {
        path: "employment.incomeStability",
        label: "Stabilite de vos revenus",
        kind: "select",
        options: [
          { value: "stable", label: "Stable" },
          { value: "variable", label: "Variable" },
          { value: "transitional", label: "En transition" },
        ],
        help: {
          meaning: "Votre niveau de regularite de revenus sur les prochains mois.",
          why: "Une stabilite plus faible appelle souvent plus de prudence sur l'epargne de securite et l'endettement.",
          example: "Exemple : Stable pour un CDI, Variable pour une activite a commissions",
        },
      }),
    ],
  },
  {
    key: "income",
    title: "Revenus mensuels",
    description:
      "Renseignez ici vos revenus nets mensuels habituels. Si un poste ne vous concerne pas, laissez 0.",
    helperTitle: "Vos entrees d'argent habituelles",
    helperWhy:
      "Le moteur calcule la marge de manoeuvre et la capacite d'epargne a partir de vos revenus mensuels nets.",
    fields: [
      createMoneyField("incomes.salaryNetMonthly", "Salaire net mensuel", {
        example: "Exemple : 3 200 EUR nets par mois",
      }),
      createMoneyField("incomes.selfEmployedNetMonthly", "Revenus independants nets", {
        example: "Exemple : 1 500 EUR moyens par mois",
      }),
      createMoneyField("incomes.rentalNetMonthly", "Revenus locatifs nets", {
        example: "Exemple : 450 EUR apres charges courantes",
      }),
      createMoneyField("incomes.pensionNetMonthly", "Pension ou retraite nette", {
        example: "Exemple : 1 800 EUR par mois",
      }),
      createMoneyField("incomes.benefitsNetMonthly", "Prestations ou aides mensuelles", {
        example: "Exemple : 250 EUR d'aides familiales",
      }),
      createMoneyField("incomes.otherNetMonthly", "Autres revenus mensuels", {
        example: "Exemple : 120 EUR de revenus annexes",
      }),
    ],
  },
  {
    key: "expenses",
    title: "Charges mensuelles",
    description:
      "Nous reconstituons ici vos sorties d'argent recurrentes pour mesurer votre budget reel et votre reste a vivre.",
    helperTitle: "Vos charges fixes et de vie courante",
    helperWhy:
      "Cette etape sert a calculer votre budget disponible, votre capacite d'epargne et les tensions eventuelles.",
    fields: [
      createMoneyField("expenses.housingMonthly", "Logement mensuel", {
        example: "Exemple : 1 250 EUR de loyer ou de mensualite principale",
      }),
      createMoneyField("expenses.livingMonthly", "Vie courante", {
        example: "Exemple : 900 EUR de courses et depenses du quotidien",
      }),
      createMoneyField("expenses.insuranceMonthly", "Assurances", {
        example: "Exemple : 130 EUR habitation, auto, sante",
      }),
      createMoneyField("expenses.transportMonthly", "Transport", {
        example: "Exemple : 180 EUR carburant, train ou parking",
      }),
      createMoneyField("expenses.educationMonthly", "Education / garde", {
        example: "Exemple : 150 EUR cantine ou creche",
      }),
      createMoneyField("expenses.taxesMonthly", "Impots et taxes", {
        example: "Exemple : 250 EUR mensualises",
      }),
      createMoneyField("expenses.leisureMonthly", "Loisirs", {
        example: "Exemple : 180 EUR restaurants, sorties, activites",
      }),
      createMoneyField("expenses.subscriptionsMonthly", "Abonnements", {
        example: "Exemple : 35 EUR streaming, telephonie, logiciels",
      }),
      createMoneyField("expenses.otherMonthly", "Autres charges", {
        example: "Exemple : 90 EUR de depenses recurrentes diverses",
      }),
    ],
  },
  {
    key: "assets",
    title: "Patrimoine et actifs",
    description:
      "Indiquez une estimation simple de ce que vous possedez aujourd'hui. Il s'agit de valeurs actuelles, pas de prix d'achat.",
    helperTitle: "Ce que vous avez deja construit",
    helperWhy:
      "Ces montants servent a mesurer votre patrimoine net, votre reserve de securite et votre diversification actuelle.",
    fields: [
      createMoneyField("assets.checkingBuffer", "Tresorerie sur compte courant", {
        example: "Exemple : 2 500 EUR disponibles immediatement",
      }),
      createMoneyField("assets.cashSavings", "Epargne de precaution", {
        example: "Exemple : 12 000 EUR sur livrets ou cash reserve",
      }),
      createMoneyField("assets.financialInvestments", "Placements financiers", {
        example: "Exemple : 25 000 EUR sur PEA, assurance-vie ou compte-titres",
      }),
      createMoneyField("assets.retirement", "Epargne retraite", {
        example: "Exemple : 8 000 EUR sur PER ou contrat retraite",
      }),
      createMoneyField("assets.realEstate", "Valeur nette immobiliere estimee", {
        example: "Exemple : 220 000 EUR de valeur de bien",
      }),
      createMoneyField("assets.crypto", "Crypto-actifs", {
        example: "Exemple : 1 500 EUR de crypto",
      }),
      createMoneyField("assets.businessEquity", "Valeur de participation ou entreprise", {
        example: "Exemple : 30 000 EUR de valeur estimee",
      }),
      createMoneyField("assets.otherAssets", "Autres actifs", {
        example: "Exemple : 5 000 EUR de valeur diverse",
      }),
    ],
  },
  {
    key: "debts",
    title: "Dettes et credits",
    description:
      "Nous regardons ici vos dettes en cours et leurs mensualites pour mesurer la pression financiere actuelle.",
    helperTitle: "Ce que vous devez encore rembourser",
    helperWhy:
      "Le niveau de dette et les mensualites influencent directement l'endettement, le budget mensuel et les marges de manoeuvre.",
    fields: [
      createMoneyField("liabilities.mortgageBalance", "Capital restant du credit immobilier", {
        example: "Exemple : 128 000 EUR restants",
      }),
      createMoneyField("liabilities.mortgagePaymentMonthly", "Mensualite credit immobilier", {
        example: "Exemple : 890 EUR par mois",
      }),
      createMoneyField("liabilities.consumerDebtBalance", "Capital restant des credits conso", {
        example: "Exemple : 7 000 EUR restants",
      }),
      createMoneyField("liabilities.consumerDebtPaymentMonthly", "Mensualites credits conso", {
        example: "Exemple : 180 EUR par mois",
      }),
      createMoneyField("liabilities.otherDebtBalance", "Autres dettes", {
        example: "Exemple : 3 000 EUR avances ou dettes diverses",
      }),
      createMoneyField("liabilities.otherDebtPaymentMonthly", "Mensualites autres dettes", {
        example: "Exemple : 90 EUR par mois",
      }),
    ],
  },
  {
    key: "objectives",
    title: "Objectifs patrimoniaux",
    description:
      "Cette derniere etape aide le moteur a prioriser les recommandations selon votre horizon et vos attentes.",
    helperTitle: "Ce que vous voulez optimiser",
    helperWhy:
      "Le bilan est plus utile si l'on sait ce que vous cherchez d'abord : securite, epargne, investissement ou revenus futurs.",
    fields: [
      createWizardField("objectives.emergencyFundTargetMonths", {
        path: "objectives.emergencyFundTargetMonths",
        label: "Nombre de mois de reserve vise",
        kind: "select",
        options: [
          { value: 3, label: "3 mois" },
          { value: 6, label: "6 mois" },
          { value: 9, label: "9 mois" },
          { value: 12, label: "12 mois" },
        ],
        help: {
          meaning: "Le niveau d'epargne de securite que vous souhaitez constituer.",
          why: "Cela sert de reference pour juger si votre reserve actuelle est suffisante ou non.",
          example: "Exemple : 6 mois pour un foyer recherchant une base prudente",
        },
      }),
      createMoneyField("objectives.targetMonthlySavings", "Objectif d'epargne mensuelle", {
        example: "Exemple : 800 EUR a mettre de cote chaque mois",
      }),
      createWizardField("objectives.investmentHorizonYears", {
        path: "objectives.investmentHorizonYears",
        label: "Horizon d'investissement",
        kind: "number",
        min: 0,
        step: 1,
        help: {
          meaning: "Le nombre d'annees pendant lesquelles vous pouvez laisser travailler votre epargne.",
          why: "Un horizon plus long permet en general une lecture plus orientee investissement.",
          example: "Exemple : 10 ans pour un projet long terme",
        },
      }),
      createWizardField("riskProfile.level", {
        path: "riskProfile.level",
        label: "Sensibilite au risque",
        kind: "select",
        options: [
          { value: "prudent", label: "Prudent" },
          { value: "balanced", label: "Equilibre" },
          { value: "dynamic", label: "Dynamique" },
        ],
        help: {
          meaning: "Le niveau de variation que vous etes pret a accepter sur vos placements.",
          why: "Cela nuance les recommandations d'investissement et de diversification.",
          example: "Exemple : Equilibre pour rechercher de la croissance avec un risque raisonnable",
        },
      }),
      createWizardField("objectives.priorities", {
        path: "objectives.priorities",
        label: "Vos priorites du moment",
        kind: "checkbox-group",
        required: true,
        options: [
          { value: "emergency_fund", label: "Constituer une reserve de securite" },
          { value: "debt_reduction", label: "Reduire les dettes" },
          { value: "long_term_investing", label: "Investir a long terme" },
          { value: "passive_income", label: "Developper des revenus passifs" },
          { value: "retirement_income", label: "Preparer la retraite" },
          { value: "tax_optimization", label: "Optimiser la fiscalite" },
        ],
        help: {
          meaning: "Les sujets que vous voulez traiter en priorite dans votre bilan.",
          why: "Le moteur s'en sert pour ordonner les recommandations et les actions prioritaires.",
          example: "Exemple : reserve de securite puis investissement long terme",
        },
      }),
    ],
  },
  {
    key: "review",
    title: "Recapitulatif final",
    description:
      "Relisez les informations essentielles avant de generer automatiquement votre bilan.",
    helperTitle: "Derniere verification",
    helperWhy:
      "Une fois confirme, le foyer est cree, le profil est enregistre et le bilan est genere automatiquement.",
    fields: [],
    isSummary: true,
  },
];

const state = {
  demoWorkspace: null,
  householdId: "",
  household: null,
  bilan: null,
  actionPlan: null,
  simulations: [],
  selectedSimulation: null,
  onboardingDraft: createDefaultOnboardingDraft(),
  wizardStepIndex: 0,
  focusedWizardField: null,
  isGeneratingWizard: false,
  draftWasRestored: false,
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
  homeDemoButton: document.querySelector("#home-demo-button"),
  homeScreen: document.querySelector("#home-screen"),
  homeStartSupport: document.querySelector("#home-start-support"),
  scenarioDescription: document.querySelector("#scenario-description"),
  scenarioFields: document.querySelector("#scenario-fields"),
  scenarioKeyInput: document.querySelector("#scenario-key-input"),
  simulationDetail: document.querySelector("#simulation-detail"),
  simulationForm: document.querySelector("#simulation-form"),
  simulationList: document.querySelector("#simulation-list"),
  wizardFeedback: document.querySelector("#wizard-feedback"),
  wizardForm: document.querySelector("#wizard-form"),
  wizardGenerateButton: document.querySelector("#wizard-generate-button"),
  wizardHelp: document.querySelector("#wizard-help"),
  wizardNextButton: document.querySelector("#wizard-next-button"),
  wizardPrevButton: document.querySelector("#wizard-prev-button"),
  wizardProgress: document.querySelector("#wizard-progress"),
  wizardSaveStatus: document.querySelector("#wizard-save-status"),
  wizardStepDescription: document.querySelector("#wizard-step-description"),
  wizardStepKicker: document.querySelector("#wizard-step-kicker"),
  wizardStepTitle: document.querySelector("#wizard-step-title"),
  wizardSummary: document.querySelector("#wizard-summary"),
  workspaceStatus: document.querySelector("#workspace-status"),
};

void bootstrap();

async function bootstrap() {
  hydrateOnboardingDraft();
  renderScenarioChoices();
  bindEvents();
  syncPresentationMode();
  renderWizard();
  await hydrateDemoWorkspace();

  const url = new URL(window.location.href);
  const householdId = url.searchParams.get("householdId");

  if (householdId) {
    await loadWorkspace(householdId, {
      selectedSimulationId: url.searchParams.get("simulationId"),
    });
    return;
  }

  renderScenarioFields(elements.scenarioKeyInput.value);
}

function bindEvents() {
  elements.homeDemoButton?.addEventListener("click", (event) => {
    const demoHref = elements.homeDemoButton.getAttribute("href");

    if (
      !state.demoWorkspace?.available
      || !state.demoWorkspace.household?.id
      || !demoHref
      || demoHref === "#"
    ) {
      event.preventDefault();
      setWorkspaceStatus("La demonstration n'est pas disponible pour le moment.");
      return;
    }

    elements.homeDemoButton.textContent = "Ouverture...";
    setWorkspaceStatus("Ouverture de la demonstration...");
  });

  elements.wizardPrevButton?.addEventListener("click", () => {
    if (state.wizardStepIndex === 0) {
      return;
    }

    state.wizardStepIndex -= 1;
    state.focusedWizardField = null;
    setWizardFeedback("", "neutral");
    renderWizard();
  });

  elements.wizardNextButton?.addEventListener("click", () => {
    const errors = validateWizardStep(wizardSteps[state.wizardStepIndex]);

    if (errors.length > 0) {
      setWizardFeedback(errors[0], "error");
      return;
    }

    state.wizardStepIndex += 1;
    state.focusedWizardField = null;
    setWizardFeedback("", "neutral");
    renderWizard();
  });

  elements.wizardGenerateButton?.addEventListener("click", async () => {
    const errors = validateAllWizardSteps();

    if (errors.length > 0) {
      state.wizardStepIndex = errors[0].stepIndex;
      state.focusedWizardField = errors[0].fieldKey ?? null;
      setWizardFeedback(errors[0].message, "error");
      renderWizard();
      return;
    }

    await submitWizard();
  });

  elements.wizardForm?.addEventListener("input", handleWizardFieldInput);
  elements.wizardForm?.addEventListener("change", handleWizardFieldInput);
  elements.wizardForm?.addEventListener("focusin", (event) => {
    const target = event.target.closest("[data-field-key]");

    if (!target) {
      return;
    }

    state.focusedWizardField = target.dataset.fieldKey;
    renderWizardHelp();
  });

  elements.scenarioKeyInput.addEventListener("change", () => {
    renderScenarioFields(elements.scenarioKeyInput.value);
  });

  elements.simulationForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    if (!state.householdId) {
      setFeedback("Generez d'abord un bilan ou ouvrez la demo avant de creer une simulation.", "error");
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
      elements.homeStartSupport.textContent =
        state.demoWorkspace.action?.description ??
        "Un foyer de demonstration complet peut etre ouvert directement.";
      setWorkspaceStatus(
        `${state.demoWorkspace.household.label} est pret. Vous pouvez aussi ouvrir la demo pour voir un exemple complet.`,
      );
      elements.homeDemoButton.href = `/?householdId=${encodeURIComponent(state.demoWorkspace.household.id)}`;
      elements.homeDemoButton.removeAttribute("aria-disabled");
      elements.homeDemoButton.textContent = state.demoWorkspace.action?.title ?? "Ouvrir la demo";
      return;
    }
  
    elements.homeStartSupport.textContent =
      "Le mode demo n'est pas disponible. Le parcours guide reste le flux principal.";
    elements.homeDemoButton.href = "#";
    elements.homeDemoButton.setAttribute("aria-disabled", "true");
    elements.homeDemoButton.textContent = "Demo indisponible";
  }

function hydrateOnboardingDraft() {
  try {
    const rawDraft = window.localStorage.getItem(ONBOARDING_STORAGE_KEY);

    if (!rawDraft) {
      return;
    }

    const parsedDraft = JSON.parse(rawDraft);

    if (!parsedDraft || typeof parsedDraft !== "object") {
      return;
    }

    state.onboardingDraft = mergeDraftWithDefaults(parsedDraft);
    state.draftWasRestored = true;
  } catch {
    state.onboardingDraft = createDefaultOnboardingDraft();
  }
}

function persistOnboardingDraft() {
  window.localStorage.setItem(ONBOARDING_STORAGE_KEY, JSON.stringify(state.onboardingDraft));
  syncWizardSaveStatus();
}

function clearOnboardingDraft() {
  window.localStorage.removeItem(ONBOARDING_STORAGE_KEY);
  state.draftWasRestored = false;
}

function renderWizard() {
  const currentStep = wizardSteps[state.wizardStepIndex];

  elements.wizardStepKicker.textContent = `Etape ${state.wizardStepIndex + 1} / ${wizardSteps.length}`;
  elements.wizardStepTitle.textContent = currentStep.title;
  elements.wizardStepDescription.textContent = currentStep.description;
  elements.wizardForm.hidden = Boolean(currentStep.isSummary);
  elements.wizardSummary.hidden = !currentStep.isSummary;
  elements.wizardPrevButton.disabled = state.wizardStepIndex === 0 || state.isGeneratingWizard;
  elements.wizardNextButton.hidden = Boolean(currentStep.isSummary);
  elements.wizardGenerateButton.hidden = !currentStep.isSummary;
  elements.wizardNextButton.disabled = state.isGeneratingWizard;
  elements.wizardGenerateButton.disabled = state.isGeneratingWizard;
  elements.wizardGenerateButton.textContent = state.isGeneratingWizard
    ? "Generation en cours..."
    : "Generer mon bilan";

  renderWizardProgress();
  renderWizardFields(currentStep);
  renderWizardSummary(currentStep);
  renderWizardHelp();
  syncWizardSaveStatus();
  focusWizardStep(currentStep);
}

function renderWizardProgress() {
  elements.wizardProgress.innerHTML = wizardSteps
    .map((step, index) => {
      const isCurrent = index === state.wizardStepIndex;
      const isComplete = index < state.wizardStepIndex;

        return `
          <article class="wizard-progress-item ${isCurrent ? "is-current" : ""} ${isComplete ? "is-complete" : ""}">
            <span class="wizard-progress-index">${index + 1}</span>
            <div>
              <strong>${escapeHtml(step.title)}</strong>
            </div>
          </article>
        `;
      })
      .join("");
}

function focusWizardStep(step = wizardSteps[state.wizardStepIndex]) {
  if (step?.isSummary) {
    return;
  }

  queueMicrotask(() => {
    const firstField = elements.wizardForm?.querySelector("input, select, textarea");

    if (firstField instanceof HTMLElement) {
      firstField.focus();
    }
  });
}

function renderWizardFields(step) {
  if (step.isSummary) {
    elements.wizardForm.innerHTML = "";
    return;
  }

  elements.wizardForm.innerHTML = step.fields.map(renderWizardField).join("");
}

function renderWizardField(field) {
  const value = getDraftValue(field.path);
  const helpMarkup = field.supportText
    ? `<p class="field-help">${escapeHtml(field.supportText)}</p>`
    : "";

  if (field.kind === "select") {
    const optionsMarkup = field.options
      .map((option) => {
        const optionValue = String(option.value);
        const isSelected = String(value) === optionValue;

        return `<option value="${escapeHtml(optionValue)}"${isSelected ? " selected" : ""}>${escapeHtml(option.label)}</option>`;
      })
      .join("");

    return `
      <label class="field" data-field-key="${escapeHtml(field.key)}">
        <span>${escapeHtml(field.label)}</span>
        <select name="${escapeHtml(field.path)}" data-field-key="${escapeHtml(field.key)}">
          ${optionsMarkup}
        </select>
        ${helpMarkup}
      </label>
    `;
  }

  if (field.kind === "checkbox-group") {
    const selectedValues = Array.isArray(value) ? value : [];
    const optionsMarkup = field.options
      .map((option) => {
        const checked = selectedValues.includes(option.value);

        return `
          <label class="choice-card">
            <input
              type="checkbox"
              name="${escapeHtml(field.path)}"
              value="${escapeHtml(option.value)}"
              data-field-key="${escapeHtml(field.key)}"
              ${checked ? "checked" : ""}
            />
            <span>${escapeHtml(option.label)}</span>
          </label>
        `;
      })
      .join("");

    return `
      <fieldset class="field field-group" data-field-key="${escapeHtml(field.key)}">
        <legend>${escapeHtml(field.label)}</legend>
        <div class="choice-grid">${optionsMarkup}</div>
        ${helpMarkup}
      </fieldset>
    `;
  }

  const inputType = field.kind === "number" ? "number" : field.kind;
  const normalizedValue = field.kind === "number" ? Number(value ?? 0) : String(value ?? "");

  return `
    <label class="field" data-field-key="${escapeHtml(field.key)}">
      <span>${escapeHtml(field.label)}</span>
      <input
        type="${escapeHtml(inputType)}"
        name="${escapeHtml(field.path)}"
        value="${escapeHtml(normalizedValue)}"
        data-field-key="${escapeHtml(field.key)}"
        ${field.placeholder ? `placeholder="${escapeHtml(field.placeholder)}"` : ""}
        ${field.min !== undefined ? `min="${escapeHtml(field.min)}"` : ""}
        ${field.step !== undefined ? `step="${escapeHtml(field.step)}"` : ""}
      />
      ${helpMarkup}
    </label>
  `;
}

function renderWizardSummary(step) {
  if (!step.isSummary) {
    elements.wizardSummary.innerHTML = "";
    return;
  }

  const monthlyIncome = sumValues([
    "incomes.salaryNetMonthly",
    "incomes.selfEmployedNetMonthly",
    "incomes.rentalNetMonthly",
    "incomes.pensionNetMonthly",
    "incomes.benefitsNetMonthly",
    "incomes.otherNetMonthly",
  ]);
  const monthlyExpenses = sumValues([
    "expenses.housingMonthly",
    "expenses.livingMonthly",
    "expenses.insuranceMonthly",
    "expenses.transportMonthly",
    "expenses.educationMonthly",
    "expenses.taxesMonthly",
    "expenses.leisureMonthly",
    "expenses.subscriptionsMonthly",
    "expenses.otherMonthly",
  ]);
  const totalAssets = sumValues([
    "assets.checkingBuffer",
    "assets.cashSavings",
    "assets.financialInvestments",
    "assets.retirement",
    "assets.realEstate",
    "assets.crypto",
    "assets.businessEquity",
    "assets.otherAssets",
  ]);
  const totalDebt = sumValues([
    "liabilities.mortgageBalance",
    "liabilities.consumerDebtBalance",
    "liabilities.otherDebtBalance",
  ]);

  elements.wizardSummary.innerHTML = `
    <div class="wizard-summary-grid">
      <article class="summary-card">
        <p class="summary-card-title">Revenus mensuels</p>
        <div class="summary-card-value">${escapeHtml(formatCurrency(monthlyIncome))}</div>
        <p class="summary-card-note">Total net mensuel declare.</p>
      </article>
      <article class="summary-card">
        <p class="summary-card-title">Charges mensuelles</p>
        <div class="summary-card-value">${escapeHtml(formatCurrency(monthlyExpenses))}</div>
        <p class="summary-card-note">Total des sorties recurrentes declarees.</p>
      </article>
      <article class="summary-card">
        <p class="summary-card-title">Actifs</p>
        <div class="summary-card-value">${escapeHtml(formatCurrency(totalAssets))}</div>
        <p class="summary-card-note">Valeur brute estimee du patrimoine financier et immobilier.</p>
      </article>
      <article class="summary-card">
        <p class="summary-card-title">Dettes</p>
        <div class="summary-card-value">${escapeHtml(formatCurrency(totalDebt))}</div>
        <p class="summary-card-note">Capital restant du credit immobilier et autres dettes.</p>
      </article>
    </div>

    <div class="wizard-review-grid">
      ${renderReviewCard("Situation personnelle", [
        getDraftValue("householdLabel") || "Foyer sans libelle",
        humanizeOptionLabel("household.maritalStatus", getDraftValue("household.maritalStatus")),
        `${getDraftValue("household.adultsCount")} adulte(s), ${getDraftValue("household.dependentsCount")} personne(s) a charge`,
        humanizeOptionLabel("household.housingStatus", getDraftValue("household.housingStatus")),
      ])}
      ${renderReviewCard("Situation professionnelle", [
        humanizeOptionLabel("employment.primaryStatus", getDraftValue("employment.primaryStatus")),
        humanizeOptionLabel("employment.incomeStability", getDraftValue("employment.incomeStability")),
      ])}
      ${renderReviewCard("Objectifs", [
        `${getDraftValue("objectives.emergencyFundTargetMonths")} mois de reserve vises`,
        `${formatCurrency(getDraftValue("objectives.targetMonthlySavings"))} d'epargne cible par mois`,
        `${getDraftValue("objectives.investmentHorizonYears")} ans d'horizon`,
        humanizeOptionLabel("riskProfile.level", getDraftValue("riskProfile.level")),
        ...getDraftValue("objectives.priorities").map((priority) =>
          humanizeOptionLabel("objectives.priorities", priority),
        ),
      ])}
    </div>
  `;
}

function renderReviewCard(title, items) {
  return `
    <article class="review-card">
      <h4>${escapeHtml(title)}</h4>
      <ul class="detail-meta-list">
        ${items.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}
      </ul>
    </article>
  `;
}

function renderWizardHelp() {
  const currentStep = wizardSteps[state.wizardStepIndex];
  const focusedField = currentStep.fields.find((field) => field.key === state.focusedWizardField)
    ?? currentStep.fields[0]
    ?? null;

  if (currentStep.isSummary) {
    elements.wizardHelp.innerHTML = `
      <article class="help-card">
        <p class="section-kicker">Avant de generer</p>
        <h3>${escapeHtml(currentStep.helperTitle)}</h3>
        <p class="helper-text">${escapeHtml(currentStep.helperWhy)}</p>
        <ul class="detail-meta-list">
          <li>Verifiez surtout les montants mensuels et les dettes en cours.</li>
          <li>Le bilan sera cree automatiquement apres validation.</li>
          <li>Vous pourrez ensuite lancer des simulations depuis le tableau de bord.</li>
        </ul>
      </article>
    `;
    return;
  }

  elements.wizardHelp.innerHTML = `
    <article class="help-card">
      <p class="section-kicker">Pourquoi cette etape</p>
      <h3>${escapeHtml(currentStep.helperTitle)}</h3>
      <p class="helper-text">${escapeHtml(currentStep.helperWhy)}</p>
    </article>
    ${
      focusedField
        ? `
          <article class="help-card help-card-focus">
            <p class="section-kicker">Champ en cours</p>
            <h3>${escapeHtml(focusedField.label)}</h3>
            <p class="helper-text"><strong>Ce que cela signifie :</strong> ${escapeHtml(focusedField.help.meaning)}</p>
            <p class="helper-text"><strong>Pourquoi on le demande :</strong> ${escapeHtml(focusedField.help.why)}</p>
            <p class="helper-text"><strong>Exemple simple :</strong> ${escapeHtml(focusedField.help.example)}</p>
          </article>
        `
        : ""
    }
  `;
}

function syncWizardSaveStatus() {
  const restoreMessage = state.draftWasRestored
    ? "Brouillon local retrouve. Vous pouvez reprendre ou ecraser vos informations."
    : "Sauvegarde locale active sur cet appareil.";
  const currentStep = wizardSteps[state.wizardStepIndex];

  elements.wizardSaveStatus.textContent = currentStep.isSummary
    ? "Verification finale avant generation du bilan."
    : restoreMessage;
}

function handleWizardFieldInput(event) {
  const target = event.target;

  if (!(target instanceof HTMLInputElement || target instanceof HTMLSelectElement)) {
    return;
  }

  const fieldKey = target.dataset.fieldKey;
  const field = findWizardFieldByKey(fieldKey);

  if (!field) {
    return;
  }

  if (field.kind === "checkbox-group") {
    const selectedValues = Array.from(
      elements.wizardForm.querySelectorAll(`input[name="${CSS.escape(field.path)}"]:checked`),
    ).map((checkbox) => checkbox.value);
    setDraftValue(field.path, selectedValues);
  } else if (field.kind === "number") {
    setDraftValue(field.path, target.value === "" ? 0 : Number(target.value));
  } else {
    setDraftValue(field.path, target.value);
  }

  state.focusedWizardField = field.key;
  persistOnboardingDraft();
  renderWizardHelp();
  setWizardFeedback("", "neutral");
}

function validateWizardStep(step) {
  if (step.isSummary) {
    return [];
  }

  const errors = [];

  for (const field of step.fields) {
    const value = getDraftValue(field.path);

    if (field.required && field.kind === "checkbox-group" && (!Array.isArray(value) || value.length === 0)) {
      errors.push(`Selectionnez au moins une option pour "${field.label}".`);
      continue;
    }

    if (field.required && field.kind !== "checkbox-group") {
      const isMissing = typeof value === "string" ? value.trim().length === 0 : value === null || value === undefined;

      if (isMissing) {
        errors.push(`Renseignez "${field.label}" pour continuer.`);
        continue;
      }
    }

    if (field.kind === "email" && String(value).trim().length > 0 && !EMAIL_PATTERN.test(String(value).trim())) {
      errors.push("Renseignez un email valide pour continuer.");
    }
  }

  return errors;
}

function validateAllWizardSteps() {
  const errors = [];

  for (let index = 0; index < wizardSteps.length; index += 1) {
    const step = wizardSteps[index];
    const stepErrors = validateWizardStep(step);

    if (stepErrors.length > 0) {
      errors.push({
        stepIndex: index,
        fieldKey: step.fields[0]?.key ?? null,
        message: stepErrors[0],
      });
      break;
    }
  }

  return errors;
}

async function submitWizard() {
  try {
    state.isGeneratingWizard = true;
    renderWizard();
    setWizardFeedback("Creation du foyer, enregistrement du profil et generation du bilan...", "neutral");

    const workspace = await apiClient.createGuidedWorkspace(buildWizardPayload());
    clearOnboardingDraft();
    state.onboardingDraft = createDefaultOnboardingDraft();
    hydrateWorkspaceSnapshot(workspace);
    setWizardFeedback("", "neutral");
    setWorkspaceStatus("Bilan genere avec succes. Vous pouvez maintenant lire le resultat ou lancer une simulation.");
    focusDashboard();
  } catch (error) {
    setWizardFeedback(error.message, "error");
  } finally {
    state.isGeneratingWizard = false;
    renderWizard();
  }
}

function buildWizardPayload() {
  return {
    ownerEmail: getDraftValue("ownerEmail"),
    label: getDraftValue("householdLabel"),
    source: "user_declared",
    changeReason: "Guided onboarding",
    patch: {
      household: { ...state.onboardingDraft.household },
      employment: { ...state.onboardingDraft.employment },
      incomes: { ...state.onboardingDraft.incomes },
      expenses: { ...state.onboardingDraft.expenses },
      assets: { ...state.onboardingDraft.assets },
      liabilities: { ...state.onboardingDraft.liabilities },
      objectives: { ...state.onboardingDraft.objectives },
      riskProfile: { ...state.onboardingDraft.riskProfile },
    },
  };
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

      hydrateWorkspaceSnapshot({
        household,
        simulations,
        bilan,
        actionPlan,
      }, selectedSimulationId);

      setWorkspaceStatus(
        bilan
          ? `Foyer charge. Synthese disponible et ${simulations.length} simulation(s) enregistree(s).`
          : "Foyer charge, mais aucun bilan courant n'est encore disponible pour afficher la synthese.",
      );
      focusDashboard();
    } catch (error) {
      clearWorkspaceState();
      setWorkspaceStatus(error.message);
      setFeedback("", "neutral");
    }
}

function hydrateWorkspaceSnapshot(workspace, selectedSimulationId = null) {
  state.household = workspace.household;
  state.householdId = workspace.household.household.id;
  state.bilan = workspace.bilan ?? null;
  state.actionPlan = workspace.actionPlan ?? null;
  state.simulations = workspace.simulations ?? [];
  state.selectedSimulation = null;

  syncPresentationMode();
  renderContextSummary();
  renderSimulationList();
  renderScenarioFields(elements.scenarioKeyInput.value);

  const nextSimulationId = selectedSimulationId ?? state.simulations[0]?.id ?? null;

  if (nextSimulationId) {
    void selectSimulation(nextSimulationId);
  } else {
    renderSimulationDetail();
    updateUrl({ householdId: state.householdId });
  }
}

function clearWorkspaceState() {
  state.householdId = "";
  state.household = null;
  state.bilan = null;
  state.actionPlan = null;
  state.simulations = [];
  state.selectedSimulation = null;
  syncPresentationMode();
  renderContextSummary();
  renderSimulationList();
  renderSimulationDetail();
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
        <h3>Generez votre bilan pour afficher la lecture immediate</h3>
        <p class="detail-headline">
          Cette zone met en avant le score global, le positionnement, la projection simple et la
          priorite du moment.
        </p>
        ${renderListBlock("Parcours recommande", [
          "Completer le parcours guide et verifier le recapitulatif",
          "Lire la synthese globale en premier",
          "Ouvrir ensuite une simulation seulement si un arbitrage est necessaire",
        ])}
      </article>
    `;
    elements.globalOverview.innerHTML = `
      <div class="empty-state">
        Le score global, le positionnement et la projection apparaitront ici une fois le bilan
        genere.
      </div>
    `;
    elements.bilanInterpretation.innerHTML = `
      <div class="empty-state">
        La lecture detaillee du bilan sera disponible apres generation du profil.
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
      '<div class="empty-state">Aucune simulation a afficher tant qu\'un bilan n\'est pas disponible.</div>';
    return;
  }

  if (state.simulations.length === 0) {
    elements.simulationList.innerHTML =
      '<div class="empty-state">Aucune simulation enregistree pour ce profil. Vous pouvez en lancer une depuis le formulaire ci-dessus.</div>';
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
      '<div class="empty-state">Selectionnez ou lancez une simulation pour afficher un comparatif simple, lisible et exploitable.</div>';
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

function setWizardFeedback(message, tone) {
  elements.wizardFeedback.textContent = message;
  elements.wizardFeedback.className = "feedback-line";

  if (tone === "error") {
    elements.wizardFeedback.classList.add("is-error");
  }
}

function setWorkspaceStatus(message) {
  elements.workspaceStatus.textContent = message;
}

function focusDashboard() {
  queueMicrotask(() => {
    elements.dashboardGrid?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  });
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

function createWizardField(key, config) {
  return {
    key,
    required: false,
    supportText: "",
    ...config,
  };
}

function createMoneyField(path, label, help = {}) {
  return createWizardField(path, {
    path,
    label,
    kind: "number",
    min: 0,
    step: 1,
    supportText: "Montant net ou valeur estimee actuelle en euros.",
    help: {
      meaning: "Le montant mensuel ou la valeur actuelle correspondant a ce poste.",
      why: "Il alimente directement les calculs du bilan patrimonial.",
      example: help.example ?? "Exemple : 0 si ce poste ne vous concerne pas",
    },
  });
}

function createDefaultOnboardingDraft() {
  return {
    ownerEmail: "",
    householdLabel: "",
    household: {
      maritalStatus: "single",
      taxResidency: "FR",
      adultsCount: 1,
      dependentsCount: 0,
      housingStatus: "tenant",
    },
    employment: {
      primaryStatus: "employee",
      incomeStability: "stable",
    },
    incomes: {
      salaryNetMonthly: 0,
      selfEmployedNetMonthly: 0,
      rentalNetMonthly: 0,
      pensionNetMonthly: 0,
      benefitsNetMonthly: 0,
      otherNetMonthly: 0,
    },
    expenses: {
      housingMonthly: 0,
      livingMonthly: 0,
      insuranceMonthly: 0,
      transportMonthly: 0,
      educationMonthly: 0,
      taxesMonthly: 0,
      leisureMonthly: 0,
      subscriptionsMonthly: 0,
      otherMonthly: 0,
    },
    assets: {
      checkingBuffer: 0,
      cashSavings: 0,
      financialInvestments: 0,
      retirement: 0,
      realEstate: 0,
      crypto: 0,
      businessEquity: 0,
      otherAssets: 0,
    },
    liabilities: {
      mortgageBalance: 0,
      consumerDebtBalance: 0,
      otherDebtBalance: 0,
      mortgagePaymentMonthly: 0,
      consumerDebtPaymentMonthly: 0,
      otherDebtPaymentMonthly: 0,
    },
    objectives: {
      emergencyFundTargetMonths: 6,
      investmentHorizonYears: 8,
      targetMonthlySavings: 0,
      priorities: ["emergency_fund"],
    },
    riskProfile: {
      level: "balanced",
    },
  };
}

function mergeDraftWithDefaults(draft) {
  const defaults = createDefaultOnboardingDraft();

  return {
    ...defaults,
    ...draft,
    household: { ...defaults.household, ...(draft.household ?? {}) },
    employment: { ...defaults.employment, ...(draft.employment ?? {}) },
    incomes: { ...defaults.incomes, ...(draft.incomes ?? {}) },
    expenses: { ...defaults.expenses, ...(draft.expenses ?? {}) },
    assets: { ...defaults.assets, ...(draft.assets ?? {}) },
    liabilities: { ...defaults.liabilities, ...(draft.liabilities ?? {}) },
    objectives: {
      ...defaults.objectives,
      ...(draft.objectives ?? {}),
      priorities: Array.isArray(draft.objectives?.priorities)
        ? draft.objectives.priorities
        : defaults.objectives.priorities,
    },
    riskProfile: { ...defaults.riskProfile, ...(draft.riskProfile ?? {}) },
  };
}

function getDraftValue(path) {
  return path.split(".").reduce((value, segment) => value?.[segment], state.onboardingDraft);
}

function setDraftValue(path, nextValue) {
  const segments = path.split(".");
  let cursor = state.onboardingDraft;

  for (let index = 0; index < segments.length - 1; index += 1) {
    cursor = cursor[segments[index]];
  }

  cursor[segments[segments.length - 1]] = nextValue;
}

function sumValues(paths) {
  return paths.reduce((total, path) => total + Number(getDraftValue(path) ?? 0), 0);
}

function findWizardFieldByKey(key) {
  if (!key) {
    return null;
  }

  for (const step of wizardSteps) {
    const field = step.fields.find((candidate) => candidate.key === key);

    if (field) {
      return field;
    }
  }

  return null;
}

function humanizeOptionLabel(path, value) {
  const field = wizardSteps
    .flatMap((step) => step.fields)
    .find((candidate) => candidate.path === path);
  const option = field?.options?.find((candidate) => String(candidate.value) === String(value));

  return option?.label ?? String(value);
}
