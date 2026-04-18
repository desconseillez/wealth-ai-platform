import { buildTrajectoryComparison } from "./trajectory-comparison.js";

const LEVEL_SCORE = {
  low: 1,
  medium: 2,
  high: 3,
};

const HORIZON_CONFIG = [
  {
    key: "short_term",
    title: "Court terme",
    horizonLabel: "0 a 30 jours",
    objective: "Stabiliser la situation et degager de la marge concrete.",
  },
  {
    key: "medium_term",
    title: "Moyen terme",
    horizonLabel: "1 a 6 mois",
    objective: "Structurer les nouveaux reflexes et valider les arbitrages utiles.",
  },
  {
    key: "long_term",
    title: "Long terme",
    horizonLabel: "6 a 24 mois",
    objective: "Construire une trajectoire patrimoniale plus solide et plus reguliere.",
  },
];

const CATEGORY_LABELS = {
  allocation: "Allocation",
  budget: "Budget",
  debt: "Dette",
  discipline: "Pilotage",
  investment: "Investissement",
  liquidity: "Epargne de securite",
};

export function buildActionPlan({ householdId, bilan, simulations = [], generatedAt }) {
  const coherentSimulations = selectLatestSimulationsByScenario(simulations);
  const candidates = [
    ...buildBilanRecommendationCandidates(bilan),
    ...buildSimulationCandidates({ bilan, simulations: coherentSimulations }),
    ...buildMaintenanceCandidates({ bilan, simulations: coherentSimulations }),
  ];
  const actions = dedupeActions(candidates)
    .map((candidate) => finalizeAction(candidate))
    .sort(sortActions)
    .map((action, index) => ({
      ...action,
      rank: index + 1,
    }));
  const sections = HORIZON_CONFIG.map((section) => ({
    ...section,
    actions: actions.filter((action) => action.horizon === section.key),
  }));
  const topActions = actions.slice(0, 3);
  const trajectoryComparison = buildTrajectoryComparison({
    bilan,
    actions,
  });

  return {
    version: "action-plan-v1",
    householdId,
    generatedAt,
    generatedFrom: {
      bilanSnapshotId: bilan.id,
      profileVersionId: bilan.profileVersionId,
      simulationsUsed: coherentSimulations.map((simulation) => ({
        id: simulation.id,
        scenarioKey: simulation.scenarioKey,
        label: simulation.label,
        createdAt: simulation.createdAt,
      })),
    },
    summary: {
      headline: buildHeadline({ bilan, topActions }),
      whyNow: buildWhyNow({ bilan, simulations: coherentSimulations, topActions }),
      strategy: buildStrategy({ topActions, bilan }),
      simulationsUsedCount: coherentSimulations.length,
      totalActions: actions.length,
    },
    topActions,
    trajectoryComparison,
    sections,
    actions,
    pedagogy: {
      prioritizationRules: [
        "L'impact mesure a quel point l'action peut ameliorer budget, securite, dette ou trajectoire patrimoniale.",
        "L'urgence mesure a quel point le sujet doit etre traite vite au regard du bilan courant.",
        "La faisabilite mesure si l'action est simple a mettre en oeuvre dans un MVP sans dependances externes.",
      ],
      limits: [
        "Le plan v1 reste deterministe et repose sur le bilan courant plus les simulations disponibles.",
        "Il ne remplace pas une validation juridique, fiscale ou bancaire pour une decision engageante.",
        "L'absence de simulation sur un sujet signifie que le plan reste guide par le bilan seul sur ce point.",
      ],
    },
  };
}

function buildBilanRecommendationCandidates(bilan) {
  return bilan.recommendations.map((recommendation) => ({
    key: `bilan:${recommendation.key}`,
    title: recommendation.title,
    category: normalizeCategory(recommendation.category),
    sourceType: "bilan_recommendation",
    sourceLabel: "Bilan courant",
    why: recommendation.rationale,
    expectedOutcome:
      recommendation.actions.find((action) => action.expectedEffect)?.expectedEffect ??
      "Ameliorer la lisibilite et la robustesse de la situation actuelle.",
    steps: normalizeActionSteps(recommendation.actions),
    watchpoints: findRelevantWatchpoints(bilan, recommendation.category),
    impact: resolveRecommendationImpact(recommendation),
    urgency: resolveRecommendationUrgency({ bilan, recommendation }),
    feasibility: resolveCategoryFeasibility(recommendation.category),
    horizon: resolveRecommendationHorizon({ bilan, recommendation }),
    basedOn: recommendation.evidence.map((item) => item.label ?? item.key ?? item.path),
    effectEstimate: estimateRecommendationEffect(recommendation),
  }));
}

function buildSimulationCandidates({ bilan, simulations }) {
  return simulations.map((simulation) => {
    const recommendedOption = simulation.result?.decisionGuide?.recommendedOption;

    if (!recommendedOption) {
      return null;
    }

    const category = resolveSimulationCategory(simulation);

    return {
      key: `simulation:${simulation.scenarioKey}:${recommendedOption.key}`,
      title: buildSimulationTitle(simulation, recommendedOption),
      category,
      sourceType: "simulation_recommendation",
      sourceLabel: simulation.label,
      why: recommendedOption.why,
      expectedOutcome: simulation.summary.headline,
      steps: normalizeStringArray(recommendedOption.nextSteps),
      watchpoints: normalizeStringArray(recommendedOption.watchpoints),
      impact: resolveSimulationImpact(simulation),
      urgency: resolveSimulationUrgency({ bilan, simulation }),
      feasibility: resolveSimulationFeasibility(simulation.scenarioKey),
      horizon: resolveSimulationHorizon(simulation),
      basedOn: [
        simulation.label,
        simulation.summary.recommendedOptionLabel ?? recommendedOption.label,
      ],
      effectEstimate: estimateSimulationEffect(simulation, recommendedOption),
    };
  }).filter(Boolean);
}

function buildMaintenanceCandidates({ bilan, simulations }) {
  const guide = getBilanGuide(bilan);
  const candidates = [];

  candidates.push({
    key: "discipline:monthly-review",
    title: "Mettre en place un suivi mensuel tres simple",
    category: "discipline",
    sourceType: "discipline",
    sourceLabel: "Pilotage du plan",
    why:
      "Un diagnostic utile ne cree de valeur que si vous suivez vraiment les quelques indicateurs qui pilotent la situation d'un mois a l'autre.",
    expectedOutcome:
      "Verifier rapidement si les actions retenues se traduisent en marge budgetaire, reserve de securite ou progression patrimoniale.",
    steps: normalizeStringArray(guide.nextSteps).slice(0, 3),
    watchpoints: [
      "Actualiser le plan si vos revenus, charges ou projets changent fortement.",
    ],
    impact: bilan.analysis.globalStatus === "fragile" ? "high" : "medium",
    urgency: bilan.analysis.globalStatus === "fragile" ? "high" : "medium",
    feasibility: "high",
    horizon: "short_term",
    basedOn: ["decisionGuide.nextSteps"],
    effectEstimate: {
      monthlyContributionDelta: 0,
      annualGrowthRateDelta: 0,
      passiveYieldRateDelta: 0,
      scoreDelta: 2,
      upfrontProductiveCapitalShift: 0,
    },
  });

  if (simulations.length > 0) {
    const latestSimulation = simulations[0];
    const simulationAction = latestSimulation.result?.decisionGuide?.recommendedOption;

    if (simulationAction) {
      candidates.push({
        key: `discipline:simulation-follow-up:${latestSimulation.scenarioKey}`,
        title: "Verifier le resultat concret apres mise en oeuvre de la simulation retenue",
        category: "discipline",
        sourceType: "discipline",
        sourceLabel: latestSimulation.label,
        why:
          "Une simulation utile doit etre verifiee dans la realite pour confirmer que l'effet attendu se materialise vraiment.",
        expectedOutcome:
          "Passer d'un scenario theorique a une decision mesurable dans le quotidien ou le patrimoine.",
        steps: [
          "Appliquer l'action retenue sur un perimetre clair.",
          "Observer l'effet reel pendant quelques semaines ou quelques mois selon le sujet.",
          "Regenerer ensuite un bilan ou une simulation pour confirmer l'impact.",
        ],
        watchpoints: [
          "Ne pas tirer de conclusion definitive sans verifier les chiffres reels apres mise en oeuvre.",
        ],
        impact: "medium",
        urgency: "medium",
        feasibility: "high",
        horizon: "medium_term",
        basedOn: [latestSimulation.label],
        effectEstimate: {
          monthlyContributionDelta: 0,
          annualGrowthRateDelta: 0,
          passiveYieldRateDelta: 0,
          scoreDelta: 2,
          upfrontProductiveCapitalShift: 0,
        },
      });
    }
  }

  return candidates;
}

function finalizeAction(candidate) {
  const priorityScore =
    (LEVEL_SCORE[candidate.impact] ?? LEVEL_SCORE.low) +
    (LEVEL_SCORE[candidate.urgency] ?? LEVEL_SCORE.low) +
    (LEVEL_SCORE[candidate.feasibility] ?? LEVEL_SCORE.low);

  return {
    ...candidate,
    categoryLabel: CATEGORY_LABELS[candidate.category] ?? candidate.category,
    priority: resolvePriority(priorityScore),
    priorityScore,
    priorityReason: buildPriorityReason(candidate),
  };
}

function buildHeadline({ bilan, topActions }) {
  if (topActions.length === 0) {
    return "Plan d'action de suivi : maintenir la discipline et rejouer le bilan a chaque changement important.";
  }

  if (bilan.analysis.globalStatus === "fragile") {
    return "Plan d'action prioritaire : stabiliser d'abord le budget et la securite du foyer.";
  }

  if (bilan.analysis.globalStatus === "a_consolider") {
    return `Plan d'action personnalise : consolider la base actuelle en commencant par '${topActions[0].title}'.`;
  }

  return `Plan d'action personnalise : transformer une situation deja exploitable en trajectoire plus robuste, en commencant par '${topActions[0].title}'.`;
}

function buildWhyNow({ bilan, simulations, topActions }) {
  const firstAction = topActions[0];

  if (!firstAction) {
    return "Le plan sert surtout a garder un rythme de suivi regulier.";
  }

  if (simulations.length > 0) {
    return `Le bilan donne la priorite, et ${simulations.length} simulation(s) recente(s) apportent des pistes deja teste(es) pour passer a l'action.`;
  }

  return "Le plan est construit a partir du bilan courant seul : il transforme les recommandations actives en actions concretes a executer.";
}

function buildStrategy({ topActions, bilan }) {
  if (topActions.length === 0) {
    return "Conserver la trajectoire, suivre les indicateurs cles et recalculer le bilan si le contexte change.";
  }

  if (bilan.analysis.globalStatus === "fragile") {
    return "Strategie v1 : stabiliser, securiser, puis seulement accelerer sur l'investissement.";
  }

  return "Strategie v1 : traiter d'abord les leviers les plus utiles et les plus realistes, puis structurer les sujets de moyen et long terme.";
}

function dedupeActions(actions) {
  const seen = new Set();

  return actions.filter((action) => {
    const identity = `${action.key}:${action.title}`;

    if (seen.has(identity)) {
      return false;
    }

    seen.add(identity);
    return true;
  });
}

function sortActions(left, right) {
  if (right.priorityScore !== left.priorityScore) {
    return right.priorityScore - left.priorityScore;
  }

  return left.title.localeCompare(right.title, "fr");
}

function selectLatestSimulationsByScenario(simulations) {
  const latestByScenario = new Map();

  for (const simulation of simulations) {
    if (!latestByScenario.has(simulation.scenarioKey)) {
      latestByScenario.set(simulation.scenarioKey, simulation);
    }
  }

  return [...latestByScenario.values()];
}

function normalizeActionSteps(actions) {
  return actions
    .map((action) => action?.label)
    .filter(Boolean)
    .slice(0, 3);
}

function normalizeStringArray(items) {
  return items
    .map((item) => {
      if (typeof item === "string") {
        return item;
      }

      if (item && typeof item === "object" && typeof item.label === "string") {
        return item.label;
      }

      return null;
    })
    .filter(Boolean);
}

function findRelevantWatchpoints(bilan, category) {
  const guide = getBilanGuide(bilan);
  const categoryText = String(category);

  return guide.watchpoints
    .filter((item) => matchesCategory(item, categoryText))
    .map((item) => item.title)
    .slice(0, 2);
}

function matchesCategory(item, category) {
  const value = `${item.key} ${item.title}`.toLowerCase();

  switch (category) {
    case "budget":
      return value.includes("budget") || value.includes("epargne") || value.includes("reste a vivre");
    case "liquidity":
      return value.includes("reserve") || value.includes("liquid") || value.includes("tresorerie");
    case "debt":
      return value.includes("endettement") || value.includes("dette") || value.includes("mensual");
    case "allocation":
      return value.includes("concentre") || value.includes("crypto") || value.includes("patrimoine");
    case "investment":
      return value.includes("invest");
    default:
      return false;
  }
}

function resolveRecommendationImpact(recommendation) {
  if (recommendation.priority === "high") {
    return "high";
  }

  if (recommendation.category === "allocation" || recommendation.category === "investment") {
    return "medium";
  }

  return "medium";
}

function resolveRecommendationUrgency({ bilan, recommendation }) {
  switch (recommendation.category) {
    case "budget":
      if (bilan.summary.keyNumbers.monthlySavingsCapacity < 0) {
        return "high";
      }

      return bilan.summary.keyNumbers.monthlySavingsCapacity < bilan.summary.keyNumbers.monthlyOutflows * 0.1
        ? "medium"
        : "low";
    case "liquidity":
      if (bilan.summary.keyNumbers.emergencyFundMonths < 1) {
        return "high";
      }

      return "medium";
    case "debt":
      if (bilan.summary.keyNumbers.debtRatio >= 0.35) {
        return "high";
      }

      return "medium";
    case "investment":
      return bilan.analysis.globalStatus === "solide" ? "medium" : "low";
    case "allocation":
      return "medium";
    default:
      return "medium";
  }
}

function resolveRecommendationHorizon({ bilan, recommendation }) {
  switch (recommendation.category) {
    case "budget":
    case "liquidity":
      return "short_term";
    case "debt":
      return bilan.summary.keyNumbers.debtRatio >= 0.35 ? "short_term" : "medium_term";
    case "investment":
      return "medium_term";
    case "allocation":
      return "long_term";
    default:
      return "medium_term";
  }
}

function resolveCategoryFeasibility(category) {
  switch (category) {
    case "budget":
    case "liquidity":
    case "discipline":
      return "high";
    case "debt":
    case "investment":
    case "allocation":
      return "medium";
    default:
      return "medium";
  }
}

function resolveSimulationCategory(simulation) {
  switch (simulation.scenarioKey) {
    case "expense_reduction":
      return "budget";
    case "prepayment_vs_investment":
      return simulation.summary.recommendedOptionKey === "prepayment" ? "debt" : "investment";
    case "pea_vs_life_insurance":
      return "investment";
    default:
      return "discipline";
  }
}

function buildSimulationTitle(simulation, recommendedOption) {
  switch (simulation.scenarioKey) {
    case "expense_reduction":
      return "Mettre en oeuvre la reduction de charges la plus utile";
    case "prepayment_vs_investment":
      return recommendedOption.key === "prepayment"
        ? "Arbitrer un remboursement anticipe partiel"
        : "Arbitrer un investissement du capital disponible";
    case "pea_vs_life_insurance":
      return `Choisir l'enveloppe prioritaire : ${recommendedOption.label}`;
    default:
      return recommendedOption.label;
  }
}

function resolveSimulationImpact(simulation) {
  const recommendedKey = simulation.summary.recommendedOptionKey;
  const option = simulation.result.options.find((candidate) => candidate.key === recommendedKey);

  if (!option) {
    return "medium";
  }

  switch (simulation.scenarioKey) {
    case "expense_reduction":
      return option.comparison.metricMap.monthly_savings_capacity.delta >= 100 ? "high" : "medium";
    case "prepayment_vs_investment":
      if (recommendedKey === "prepayment") {
        return option.projections.monthlyPaymentSaved >= 100 ? "high" : "medium";
      }

      return option.projections.projectedGain >= 5000 ? "high" : "medium";
    case "pea_vs_life_insurance":
      return "medium";
    default:
      return "medium";
  }
}

function resolveSimulationUrgency({ bilan, simulation }) {
  switch (simulation.scenarioKey) {
    case "expense_reduction":
      return bilan.analysis.globalStatus === "fragile" ? "high" : "medium";
    case "prepayment_vs_investment":
      return simulation.summary.recommendedOptionKey === "prepayment" &&
        bilan.summary.keyNumbers.debtRatio >= 0.3
        ? "high"
        : "medium";
    case "pea_vs_life_insurance":
      return bilan.analysis.globalStatus === "solide" ? "medium" : "low";
    default:
      return "medium";
  }
}

function resolveSimulationFeasibility(scenarioKey) {
  switch (scenarioKey) {
    case "expense_reduction":
      return "high";
    case "prepayment_vs_investment":
      return "medium";
    case "pea_vs_life_insurance":
      return "medium";
    default:
      return "medium";
  }
}

function resolveSimulationHorizon(simulation) {
  switch (simulation.scenarioKey) {
    case "expense_reduction":
      return "short_term";
    case "prepayment_vs_investment":
      return simulation.summary.recommendedOptionKey === "prepayment"
        ? "medium_term"
        : "long_term";
    case "pea_vs_life_insurance":
      return "long_term";
    default:
      return "medium_term";
  }
}

function resolvePriority(priorityScore) {
  if (priorityScore >= 8) {
    return "high";
  }

  if (priorityScore >= 6) {
    return "medium";
  }

  return "low";
}

function buildPriorityReason(candidate) {
  return `Impact ${translateLevel(candidate.impact)}, urgence ${translateLevel(candidate.urgency)}, faisabilite ${translateLevel(candidate.feasibility)}.`;
}

function translateLevel(level) {
  switch (level) {
    case "high":
      return "forts";
    case "medium":
      return "moyens";
    default:
      return "plus limites";
  }
}

function normalizeCategory(category) {
  return category === "debt" ? "debt" : category;
}

function getBilanGuide(bilan) {
  if (bilan.restitution?.decisionGuide) {
    return bilan.restitution.decisionGuide;
  }

  return {
    watchpoints: (bilan.analysis?.watchpoints ?? []).map((item) => ({
      key: item.key,
      title: item.title,
    })),
    nextSteps: [
      "Verifier les recommandations prioritaires du bilan.",
      "Mettre a jour le bilan si la situation a change.",
    ],
  };
}

function estimateRecommendationEffect(recommendation) {
  switch (recommendation.category) {
    case "budget":
      return {
        monthlyContributionDelta: recommendation.priority === "high" ? 140 : 80,
        annualGrowthRateDelta: 0,
        passiveYieldRateDelta: 0,
        scoreDelta: recommendation.priority === "high" ? 7 : 4,
        upfrontProductiveCapitalShift: 0,
      };
    case "liquidity":
      return {
        monthlyContributionDelta: 0,
        annualGrowthRateDelta: 0,
        passiveYieldRateDelta: 0,
        scoreDelta: recommendation.priority === "high" ? 6 : 4,
        upfrontProductiveCapitalShift: 0,
      };
    case "debt":
      return {
        monthlyContributionDelta: recommendation.priority === "high" ? 110 : 60,
        annualGrowthRateDelta: 0,
        passiveYieldRateDelta: 0,
        scoreDelta: recommendation.priority === "high" ? 6 : 4,
        upfrontProductiveCapitalShift: 0,
      };
    case "investment":
      return {
        monthlyContributionDelta: 0,
        annualGrowthRateDelta: recommendation.priority === "high" ? 0.005 : 0.003,
        passiveYieldRateDelta: recommendation.priority === "high" ? 0.003 : 0.002,
        scoreDelta: recommendation.priority === "high" ? 5 : 3,
        upfrontProductiveCapitalShift: 0,
      };
    case "allocation":
      return {
        monthlyContributionDelta: 0,
        annualGrowthRateDelta: 0.003,
        passiveYieldRateDelta: 0.002,
        scoreDelta: 3,
        upfrontProductiveCapitalShift: 0,
      };
    default:
      return {
        monthlyContributionDelta: 0,
        annualGrowthRateDelta: 0,
        passiveYieldRateDelta: 0,
        scoreDelta: 2,
        upfrontProductiveCapitalShift: 0,
      };
  }
}

function estimateSimulationEffect(simulation, recommendedOption) {
  switch (simulation.scenarioKey) {
    case "expense_reduction":
      return {
        monthlyContributionDelta: Math.max(
          Number(recommendedOption.comparison?.metricMap?.monthly_savings_capacity?.delta ?? 0),
          0,
        ),
        annualGrowthRateDelta: 0,
        passiveYieldRateDelta: 0,
        scoreDelta: estimateScoreDeltaFromSimulation(recommendedOption, 4),
        upfrontProductiveCapitalShift: 0,
      };
    case "prepayment_vs_investment":
      if (recommendedOption.key === "prepayment") {
        return {
          monthlyContributionDelta: Number(recommendedOption.projections?.monthlyPaymentSaved ?? 0),
          annualGrowthRateDelta: 0,
          passiveYieldRateDelta: 0,
          scoreDelta: estimateScoreDeltaFromSimulation(recommendedOption, 5),
          upfrontProductiveCapitalShift: 0,
        };
      }

      return {
        monthlyContributionDelta: 0,
        annualGrowthRateDelta: 0.005,
        passiveYieldRateDelta: 0.003,
        scoreDelta: estimateScoreDeltaFromSimulation(recommendedOption, 4),
        upfrontProductiveCapitalShift: Number(simulation.inputs?.usableCapital ?? simulation.inputs?.availableCapital ?? 0),
      };
    case "pea_vs_life_insurance":
      return {
        monthlyContributionDelta: 0,
        annualGrowthRateDelta:
          recommendedOption.key === "pea"
            ? 0.005
            : 0.003,
        passiveYieldRateDelta:
          recommendedOption.key === "pea"
            ? 0.003
            : 0.002,
        scoreDelta: estimateScoreDeltaFromSimulation(recommendedOption, 3),
        upfrontProductiveCapitalShift: Number(
          simulation.inputs?.usableInitialContribution ?? simulation.inputs?.initialContribution ?? 0,
        ),
      };
    default:
      return {
        monthlyContributionDelta: 0,
        annualGrowthRateDelta: 0,
        passiveYieldRateDelta: 0,
        scoreDelta: 2,
        upfrontProductiveCapitalShift: 0,
      };
  }
}

function estimateScoreDeltaFromSimulation(option, fallback) {
  const positiveDeltas = (option.comparison?.scores ?? [])
    .map((score) => Number(score.delta ?? 0))
    .filter((value) => value > 0);

  if (positiveDeltas.length === 0) {
    return fallback;
  }

  return Math.max(
    roundTo(
      positiveDeltas.reduce((sum, value) => sum + value, 0) / positiveDeltas.length,
      1,
    ),
    fallback,
  );
}

function roundTo(value, decimals) {
  const factor = 10 ** decimals;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}
