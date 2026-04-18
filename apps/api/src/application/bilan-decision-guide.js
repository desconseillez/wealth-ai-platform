const PRIORITY_RANK = {
  high: 0,
  medium: 1,
  low: 2,
};

export function buildBilanDecisionGuide({ profile, summary, metrics, analysis, scores, recommendations }) {
  const metricMap = indexByKey(metrics);
  const scoreMap = indexByKey(scores);
  const strengths = collectStrengths({ analysis, summary, metricMap, scoreMap });
  const weaknesses = collectWeaknesses({ analysis, summary, metricMap, scoreMap });
  const watchpoints = collectWatchpoints({ analysis, summary, metricMap, profile });
  const recommendedActions = buildRecommendedActions(recommendations);
  const nextSteps = buildNextSteps({ recommendedActions, weaknesses, watchpoints, profile });

  return {
    version: "bilan-decision-v1",
    situationReading: buildSituationReading({ summary, metricMap, analysis, profile }),
    globalSynthesis: {
      headline: buildGlobalSynthesisHeadline(analysis.globalStatus),
      summary: buildGlobalSynthesisBody({ summary, metricMap, analysis, profile }),
      recommendedFocus: buildRecommendedFocus({ analysis, recommendedActions, watchpoints }),
    },
    strengths,
    weaknesses,
    recommendedActions,
    watchpoints,
    nextSteps,
    pedagogy: buildPedagogy({ analysis, profile }),
  };
}

function collectStrengths({ analysis, summary, metricMap, scoreMap }) {
  const items = [
    ...analysis.strengths.map((item) =>
      createDecisionItem({
        key: item.key,
        title: item.title,
        priority: "medium",
        why: item.explanation,
        evidence: item.evidence,
      }),
    ),
  ];

  if (summary.keyNumbers.netWorth > 0) {
    items.push(
      createDecisionItem({
        key: "positive_net_worth",
        title: "Patrimoine net positif",
        priority: "medium",
        why: "Le patrimoine declare reste globalement superieur aux dettes en cours, ce qui offre une base patrimoniale exploitable.",
        evidence: ["net_worth", "total_assets", "total_liabilities"],
      }),
    );
  }

  if (scoreMap.borrowing_capacity_score?.band === "solide") {
    items.push(
      createDecisionItem({
        key: "borrowing_capacity_solid",
        title: "Capacite d'endettement plutot confortable",
        priority: "medium",
        why: "Le foyer conserve une marge de manoeuvre correcte pour absorber un futur financement sans desequilibrer son budget courant.",
        evidence: ["borrowing_capacity_score", "debt_ratio", "living_remainder"],
      }),
    );
  }

  if (scoreMap.investment_readiness_score?.band === "pret") {
    items.push(
      createDecisionItem({
        key: "investment_readiness_ready",
        title: "Base suffisamment solide pour investir progressivement",
        priority: "medium",
        why: "Le foyer combine reserve, surplus et objectifs suffisamment lisibles pour envisager des investissements progressifs.",
        evidence: ["investment_readiness_score", "emergency_fund_months", "monthly_savings_capacity"],
      }),
    );
  }

  return dedupeDecisionItems(items).slice(0, 4);
}

function collectWeaknesses({ analysis, summary, metricMap, scoreMap }) {
  const items = [
    ...analysis.watchpoints.map((item) =>
      createDecisionItem({
        key: item.key,
        title: item.title,
        priority: resolvePriorityFromSeverity(item.severity),
        why: item.explanation,
        evidence: item.evidence,
      }),
    ),
  ];

  if (scoreMap.borrowing_capacity_score?.band === "fragile") {
    items.push(
      createDecisionItem({
        key: "borrowing_capacity_fragile",
        title: "Marge d'endettement trop contrainte",
        priority: "high",
        why: "La capacite d'endettement ressort en zone fragile : un nouveau projet finance risquerait de comprimer encore davantage le reste a vivre.",
        evidence: ["borrowing_capacity_score", "debt_ratio", "living_remainder"],
      }),
    );
  }

  if (scoreMap.investment_readiness_score?.band === "premature") {
    items.push(
      createDecisionItem({
        key: "investment_readiness_premature",
        title: "Nouveaux investissements a temporiser",
        priority: "high",
        why: "Le bilan ne montre pas encore une base suffisamment robuste pour investir sereinement sans fragiliser le court terme.",
        evidence: ["investment_readiness_score", "emergency_fund_months", "monthly_savings_capacity"],
      }),
    );
  }

  if (summary.keyNumbers.netWorth < 0) {
    items.push(
      createDecisionItem({
        key: "negative_net_worth",
        title: "Patrimoine net negatif",
        priority: "medium",
        why: "Les dettes restantes depassent encore la valeur des actifs declares. Ce point ne bloque pas tout, mais il doit etre suivi dans le temps.",
        evidence: ["net_worth", "total_assets", "total_liabilities"],
      }),
    );
  }

  if (metricMap.target_monthly_savings_gap?.value < 0) {
    items.push(
      createDecisionItem({
        key: "target_savings_gap_negative",
        title: "Objectif d'epargne non atteint",
        priority: "medium",
        why: "La capacite d'epargne actuelle reste inferieure a l'objectif mensuel vise, ce qui ralentit les projets futurs.",
        evidence: ["target_monthly_savings_gap", "monthly_savings_capacity"],
      }),
    );
  }

  return dedupeDecisionItems(items).slice(0, 4);
}

function collectWatchpoints({ analysis, summary, metricMap, profile }) {
  const items = [];

  if (metricMap.emergency_fund_months?.value < 1) {
    items.push(
      createDecisionItem({
        key: "emergency_fund_critical_watchpoint",
        title: "Aleas du quotidien mal absorbes",
        priority: "high",
        why: "Avec moins d'un mois de reserve, le moindre imprevu peut forcer un decouvert, un credit ou un arbitrage patrimonial subi.",
        evidence: ["emergency_fund_months", "liquid_assets", "total_monthly_outflows"],
      }),
    );
  }

  if (summary.keyNumbers.debtRatio >= 0.35) {
    items.push(
      createDecisionItem({
        key: "debt_pressure_watchpoint",
        title: "Pression des mensualites sur le quotidien",
        priority: "high",
        why: "Un taux d'endettement eleve limite la souplesse budgetaire et peut reduire la capacite a financer un nouveau projet ou absorber une baisse de revenus.",
        evidence: ["debt_ratio", "total_monthly_debt_payments", "living_remainder"],
      }),
    );
  }

  if (metricMap.allocation_real_estate_share?.value >= 0.7) {
    items.push(
      createDecisionItem({
        key: "real_estate_concentration_watchpoint",
        title: "Patrimoine tres concentre en immobilier",
        priority: "medium",
        why: "Une exposition immobiliere dominante peut reduire la disponibilite immediate et compliquer les arbitrages rapides.",
        evidence: ["allocation_real_estate_share", "total_assets"],
      }),
    );
  }

  if (metricMap.allocation_crypto_share?.value > resolveCryptoAlertThreshold(profile.riskProfile.level)) {
    items.push(
      createDecisionItem({
        key: "crypto_exposure_watchpoint",
        title: "Exposition crypto a surveiller",
        priority: "medium",
        why: "Le poids des crypto-actifs devient significatif au regard du profil de risque declare et peut accentuer la volatilite de la situation patrimoniale.",
        evidence: ["allocation_crypto_share", "asset_allocation"],
      }),
    );
  }

  if (summary.keyNumbers.livingRemainder < 600) {
    items.push(
      createDecisionItem({
        key: "thin_living_remainder_watchpoint",
        title: "Reste a vivre serre",
        priority: "medium",
        why: "Le budget conserve peu de marge apres dettes et charges essentielles, ce qui rend les mois plus tendus en cas d'imprevu ou de depense ponctuelle.",
        evidence: ["living_remainder", "essential_monthly_expenses"],
      }),
    );
  }

  items.push(
    ...analysis.watchpoints
      .filter((item) => item.severity === "high")
      .map((item) =>
        createDecisionItem({
          key: `${item.key}_analysis_watchpoint`,
          title: item.title,
          priority: "high",
          why: item.explanation,
          evidence: item.evidence,
        }),
      ),
  );

  return dedupeDecisionItems(items).slice(0, 4);
}

function buildRecommendedActions(recommendations) {
  return recommendations.slice(0, 4).map((recommendation) => ({
    key: recommendation.key,
    title: recommendation.title,
    priority: recommendation.priority,
    why: recommendation.rationale,
    category: recommendation.category,
    expectedBenefit: resolveExpectedBenefit(recommendation.category),
    steps: recommendation.actions.slice(0, 3).map((action) => action.label),
  }));
}

function buildNextSteps({ recommendedActions, weaknesses, watchpoints, profile }) {
  const steps = [];

  for (const action of recommendedActions) {
    for (const step of action.steps) {
      if (!steps.includes(step)) {
        steps.push(step);
      }
    }
  }

  if (
    weaknesses.some((item) => item.key.includes("budget") || item.key.includes("savings")) &&
    !steps.includes("Lister les charges compressibles et definir un objectif de reduction mensuelle realiste.")
  ) {
    steps.push("Lister les charges compressibles et definir un objectif de reduction mensuelle realiste.");
  }

  if (
    watchpoints.some((item) => item.key.includes("emergency_fund")) &&
    !steps.includes("Bloquer une poche de tresorerie de securite avant tout nouvel investissement optionnel.")
  ) {
    steps.push("Bloquer une poche de tresorerie de securite avant tout nouvel investissement optionnel.");
  }

  if (
    profile.objectives.targetMonthlySavings > 0 &&
    !steps.includes("Verifier chaque mois l'ecart entre l'epargne visee et l'epargne effectivement degagee.")
  ) {
    steps.push("Verifier chaque mois l'ecart entre l'epargne visee et l'epargne effectivement degagee.");
  }

  return steps.slice(0, 4);
}

function buildSituationReading({ summary, metricMap, analysis, profile }) {
  const monthlySavingsCapacity = summary.keyNumbers.monthlySavingsCapacity;
  const debtRatio = summary.keyNumbers.debtRatio;
  const emergencyFundMonths = summary.keyNumbers.emergencyFundMonths;
  const targetEmergencyFund = profile.objectives.emergencyFundTargetMonths;

  if (analysis.globalStatus === "fragile") {
    if (monthlySavingsCapacity < 0) {
      return "Votre situation actuelle doit d'abord etre stabilisee : le budget mensuel est negatif, ce qui rend tout nouveau projet secondaire tant que la marge n'est pas redevenue positive.";
    }

    if (emergencyFundMonths < 1) {
      return "Votre budget tient encore, mais la reserve de securite est trop courte pour absorber un alea sereinement. La priorite est de reconstituer un matelas liquide avant d'aller plus loin.";
    }

    if (debtRatio >= 0.35) {
      return "La pression des dettes sur vos revenus limite deja fortement votre souplesse. Avant tout arbitrage patrimonial, il faut desserrer cette contrainte.";
    }
  }

  if (analysis.globalStatus === "a_consolider") {
    if (emergencyFundMonths < targetEmergencyFund) {
      return "La base du foyer est exploitable, mais elle reste a consolider : votre reserve de securite n'atteint pas encore le niveau cible et cela limite la serenite des prochaines decisions.";
    }

    if (metricMap.target_monthly_savings_gap?.value < 0) {
      return "La situation est globalement tenable, mais l'epargne degagee ne suit pas encore le rythme de vos objectifs. Il faut rendre votre plan d'action plus regulier.";
    }

    return "Votre situation actuelle est relativement stable, avec quelques points de vigilance qui meritent d'etre corriges avant de passer a des decisions patrimoniales plus ambitieuses.";
  }

  return "Votre base budgetaire et patrimoniale parait saine : vous disposez d'une situation suffisamment lisible pour piloter vos prochaines decisions avec davantage de serenite.";
}

function buildGlobalSynthesisHeadline(globalStatus) {
  switch (globalStatus) {
    case "fragile":
      return "Lecture globale : priorite a la stabilisation";
    case "a_consolider":
      return "Lecture globale : base correcte, mais encore a consolider";
    case "solide":
      return "Lecture globale : base saine pour avancer";
    default:
      return "Lecture globale : situation globalement equilibree";
  }
}

function buildGlobalSynthesisBody({ summary, metricMap, analysis, profile }) {
  const savingsText =
    summary.keyNumbers.monthlySavingsCapacity >= 0
      ? `vous degagez environ ${formatCurrency(summary.keyNumbers.monthlySavingsCapacity)} par mois`
      : `votre budget manque d'environ ${formatCurrency(Math.abs(summary.keyNumbers.monthlySavingsCapacity))} par mois`;
  const debtText = `le taux d'endettement ressort a ${formatPercent(summary.keyNumbers.debtRatio)}`;
  const liquidityText = `la reserve liquide couvre ${formatMonths(summary.keyNumbers.emergencyFundMonths)} pour un objectif de ${profile.objectives.emergencyFundTargetMonths} mois`;
  const diversificationText =
    metricMap.allocation_real_estate_share?.value >= 0.7
      ? "le patrimoine reste encore tres concentre en immobilier"
      : "la structure patrimoniale parait globalement exploitable a ce stade";

  return `${analysis.headline} Aujourd'hui, ${savingsText}, ${debtText} et ${liquidityText}. Cote patrimoine, ${diversificationText}.`;
}

function buildRecommendedFocus({ analysis, recommendedActions, watchpoints }) {
  if (recommendedActions.length > 0) {
    return `Priorite de travail : ${recommendedActions[0].title}.`;
  }

  if (analysis.focusAreas.length > 0) {
    return `Priorite de travail : ${capitalize(analysis.focusAreas[0])}.`;
  }

  if (watchpoints.length > 0) {
    return `Priorite de travail : ${watchpoints[0].title}.`;
  }

  return "Priorite de travail : conserver cette trajectoire et mettre a jour le bilan a chaque changement important.";
}

function buildPedagogy({ analysis, profile }) {
  return {
    howToRead:
      "Commencez par la lecture globale, puis regardez les points faibles priorises et les prochaines actions. Les recommandations detaillees servent ensuite a passer du diagnostic a l'action.",
    assumptionsExplained: [
      {
        title: "Base mensuelle nette",
        explanation:
          "Les revenus, charges et mensualites sont interpretes comme des montants nets mensuels stables declares par le foyer.",
      },
      {
        title: "Analyse patrimoniale simplifiee",
        explanation:
          "Le patrimoine est lu par grandes classes d'actifs et l'endettement par encours et mensualites, sans modelisation juridique ou fiscale fine a ce stade.",
      },
      {
        title: "Objectifs declares",
        explanation:
          `Les objectifs du foyer servent de repere d'analyse, notamment l'objectif d'epargne mensuelle (${formatCurrency(profile.objectives.targetMonthlySavings)}) et la reserve cible (${profile.objectives.emergencyFundTargetMonths} mois).`,
      },
    ],
    calculationLimits: [
      ...analysis.assumptions,
      "Le moteur v1 n'integre pas encore les calculs fiscaux detailles, les frais reels, ni les specificites de montage juridique.",
      "Les donnees externes de marche, de taux et de fiscalite ne sont pas encore injectees en temps reel dans cette lecture.",
      "Cette restitution aide a prioriser les sujets, mais elle ne remplace pas une validation experte pour une decision engageante.",
    ],
  };
}

function createDecisionItem({ key, title, priority, why, evidence }) {
  return {
    key,
    title,
    priority,
    why,
    evidence,
  };
}

function dedupeDecisionItems(items) {
  const seen = new Set();

  return items
    .filter((item) => {
      const identity = `${item.key}:${item.title}`;

      if (seen.has(identity)) {
        return false;
      }

      seen.add(identity);
      return true;
    })
    .sort(sortDecisionItems);
}

function sortDecisionItems(left, right) {
  const priorityDelta =
    (PRIORITY_RANK[left.priority] ?? PRIORITY_RANK.low) -
    (PRIORITY_RANK[right.priority] ?? PRIORITY_RANK.low);

  if (priorityDelta !== 0) {
    return priorityDelta;
  }

  return left.title.localeCompare(right.title, "fr");
}

function resolvePriorityFromSeverity(severity) {
  switch (severity) {
    case "high":
      return "high";
    case "medium":
      return "medium";
    default:
      return "low";
  }
}

function resolveExpectedBenefit(category) {
  switch (category) {
    case "budget":
      return "Retrouver une marge budgetaire plus stable et plus previsible.";
    case "liquidity":
      return "Mieux absorber les imprevus sans casser les autres projets.";
    case "allocation":
      return "Rendre la structure patrimoniale plus coherente avec les objectifs et le profil de risque.";
    case "investment":
      return "Investir de maniere plus progressive et mieux structuree.";
    case "borrowing":
      return "Ameliorer la soutenabilite du budget et la marge pour un futur financement.";
    default:
      return "Rendre la situation plus lisible et plus pilotable.";
  }
}

function resolveCryptoAlertThreshold(riskLevel) {
  switch (riskLevel) {
    case "prudent":
      return 0.05;
    case "dynamic":
      return 0.2;
    default:
      return 0.1;
  }
}

function indexByKey(items) {
  return Object.fromEntries(items.map((item) => [item.key, item]));
}

function capitalize(value) {
  if (!value) {
    return "";
  }

  return value[0].toUpperCase() + value.slice(1);
}

function formatCurrency(value) {
  return `${Math.round(Number(value) || 0).toLocaleString("fr-FR")} EUR`;
}

function formatPercent(value) {
  return `${Math.round((Number(value) || 0) * 1000) / 10} %`;
}

function formatMonths(value) {
  return `${Math.round((Number(value) || 0) * 10) / 10} mois`;
}
