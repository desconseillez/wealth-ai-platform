const PROFILE_ASSUMPTIONS = {
  prudent: {
    annualGrowthRate: 0.03,
    passiveYieldRate: 0.025,
  },
  balanced: {
    annualGrowthRate: 0.05,
    passiveYieldRate: 0.035,
  },
  dynamic: {
    annualGrowthRate: 0.065,
    passiveYieldRate: 0.045,
  },
};

export function buildGlobalOverview({ profile, summary, metrics, analysis, scores, recommendations }) {
  const metricMap = indexByKey(metrics);
  const scoreMap = indexByKey(scores);
  const assumptions = resolveAssumptions(profile.riskProfile.level);
  const globalScore = buildGlobalScore({ metricMap, scoreMap });
  const positioning = buildPositioning({
    profile,
    summary,
    metricMap,
    analysis,
    globalScore,
  });
  const projection = buildProjection({
    profile,
    summary,
    metricMap,
    assumptions,
  });
  const opportunities = buildOpportunities({
    profile,
    summary,
    metricMap,
    scoreMap,
    recommendations,
    projection,
  });

  return {
    version: "global-overview-v1",
    globalScore,
    positioning,
    projection,
    opportunities,
    pedagogy: {
      assumptionsExplained: [
        {
          title: "Score global deterministe",
          explanation:
            "Le score global combine budget, securite, flexibilite d'endettement et preparation a l'investissement. Il sert de repere pedagogique, pas de note definitive.",
        },
        {
          title: "Projection simplifiee",
          explanation:
            `La projection retient un horizon de ${projection.horizonYears} ans, une croissance annuelle de ${formatPercent(assumptions.annualGrowthRate)} et un rendement passif de ${formatPercent(assumptions.passiveYieldRate)} sur la poche financiere investissable.`,
        },
        {
          title: "Stabilite du contexte",
          explanation:
            "Les revenus, charges, dettes et grands actifs sont supposes stables hors actions volontaires de votre part.",
        },
      ],
      limits: [
        "Le score global ne remplace pas l'analyse detaillee du bilan ou des recommandations.",
        "La projection ne tient pas compte des impots reels, des frais, des variations de marche ni des revalorisations immobilieres detaillees.",
        "Les opportunites detectees sont des pistes prioritaires a verifier, pas des injonctions automatiques.",
      ],
    },
  };
}

function buildGlobalScore({ metricMap, scoreMap }) {
  const components = [
    buildBudgetComponent(metricMap),
    buildLiquidityComponent(metricMap),
    buildBorrowingComponent(scoreMap),
    buildInvestmentComponent(scoreMap),
  ];
  const value = roundTo(
    components.reduce((sum, component) => sum + component.weightedValue, 0),
    1,
  );

  return {
    label: "Score global patrimonial",
    value,
    band: resolveGlobalBand(value),
    summary: buildGlobalScoreSummary({ value, components }),
    components: components.map((component) => ({
      key: component.key,
      title: component.title,
      value: component.value,
      weight: component.weight,
      explanation: component.explanation,
    })),
  };
}

function buildBudgetComponent(metricMap) {
  const savingsRate = Number(metricMap.monthly_savings_rate?.value ?? 0);
  const savingsCapacity = Number(metricMap.monthly_savings_capacity?.value ?? 0);
  const livingRemainder = Number(metricMap.living_remainder?.value ?? 0);
  const score = roundTo(
    normalizeHigher({
      value: savingsRate,
      badAtOrBelow: 0,
      goodAtOrAbove: 0.15,
    }) *
      0.4 +
      normalizeHigher({
        value: savingsCapacity,
        badAtOrBelow: 0,
        goodAtOrAbove: 1200,
      }) *
        0.3 +
      normalizeHigher({
        value: livingRemainder,
        badAtOrBelow: 400,
        goodAtOrAbove: 1800,
      }) *
        0.3,
    1,
  );

  return {
    key: "budget_resilience",
    title: "Budget et marge de manoeuvre",
    value: score,
    weight: 0.35,
    weightedValue: roundTo(score * 0.35, 1),
    explanation:
      "Mesure la qualite du budget courant a partir de la capacite d'epargne, du taux d'epargne et du reste a vivre.",
  };
}

function buildLiquidityComponent(metricMap) {
  const emergencyFundMonths = Number(metricMap.emergency_fund_months?.value ?? 0);
  const score = roundTo(
    normalizeHigher({
      value: emergencyFundMonths,
      badAtOrBelow: 0,
      goodAtOrAbove: 6,
    }),
    1,
  );

  return {
    key: "liquidity_safety",
    title: "Securite de tresorerie",
    value: score,
    weight: 0.25,
    weightedValue: roundTo(score * 0.25, 1),
    explanation:
      "Mesure la capacite du foyer a absorber un alea sans devoir arbitrer dans l'urgence.",
  };
}

function buildBorrowingComponent(scoreMap) {
  const rawValue = Number(scoreMap.borrowing_capacity_score?.value ?? 0);

  return {
    key: "borrowing_flexibility",
    title: "Flexibilite d'endettement",
    value: rawValue,
    weight: 0.2,
    weightedValue: roundTo(rawValue * 0.2, 1),
    explanation:
      "Reprend le score de capacite d'endettement pour evaluer la pression des dettes sur les marges futures.",
  };
}

function buildInvestmentComponent(scoreMap) {
  const rawValue = Number(scoreMap.investment_readiness_score?.value ?? 0);

  return {
    key: "investment_readiness",
    title: "Preparation a la croissance patrimoniale",
    value: rawValue,
    weight: 0.2,
    weightedValue: roundTo(rawValue * 0.2, 1),
    explanation:
      "Reprend le score de preparation a l'investissement pour estimer la capacite a structurer la croissance du patrimoine.",
  };
}

function buildPositioning({ profile, summary, metricMap, analysis, globalScore }) {
  const debtRatio = summary.keyNumbers.debtRatio;
  const emergencyFundMonths = summary.keyNumbers.emergencyFundMonths;
  const monthlySavingsCapacity = summary.keyNumbers.monthlySavingsCapacity;
  const targetEmergencyFund = profile.objectives.emergencyFundTargetMonths;
  const monthlySavingsRate = Number(metricMap.monthly_savings_rate?.value ?? 0);

  if (monthlySavingsCapacity < 0 || emergencyFundMonths < 1 || debtRatio >= 0.4) {
    return {
      key: "a_stabiliser",
      label: "A stabiliser",
      tone: "fragile",
      explanation:
        "La priorite reste de reprendre le controle du budget et de la securite court terme avant d'accelerer sur les sujets patrimoniaux.",
      why:
        "Le bilan montre au moins un point de fragilite majeure : budget, reserve ou pression d'endettement.",
    };
  }

  if (analysis.globalStatus === "a_consolider" || globalScore.value < 55) {
    return {
      key: "en_consolidation",
      label: "En consolidation",
      tone: "consolider",
      explanation:
        "La base existe, mais plusieurs leviers doivent encore etre consolides pour rendre la trajectoire plus sereine.",
      why:
        "Le foyer n'est pas en alerte, mais la marge de securite et la regularite de la trajectoire restent encore insuffisantes.",
    };
  }

  if (
    globalScore.value >= 80 &&
    emergencyFundMonths >= targetEmergencyFund &&
    debtRatio < 0.25 &&
    monthlySavingsRate >= 0.15
  ) {
    return {
      key: "optimise",
      label: "Optimise",
      tone: "solide",
      explanation:
        "La situation combine marge budgetaire, reserve et preparation suffisantes pour piloter des arbitrages plus ambitieux.",
      why:
        "Le bilan courant parait structurellement robuste dans le cadre du MVP.",
    };
  }

  return {
    key: "equilibre",
    label: "Equilibre",
    tone: "solide",
    explanation:
      "Le foyer repose sur une base relativement saine et peut commencer a arbitrer ses priorites avec plus de confort.",
    why:
      "Le bilan est globalement stable, meme si quelques optimisations restent encore pertinentes.",
  };
}

function buildProjection({ profile, summary, metricMap, assumptions }) {
  const horizonYears = clamp(profile.objectives.investmentHorizonYears || 8, 3, 12);
  const targetEmergencyReserve =
    Number(metricMap.total_monthly_outflows?.value ?? 0) * profile.objectives.emergencyFundTargetMonths;
  const liquidAssets = Number(metricMap.liquid_assets?.value ?? 0);
  const liquidSurplus = Math.max(liquidAssets - targetEmergencyReserve, 0);
  const currentGrowthCapital =
    Number(profile.assets.financialInvestments) + Number(profile.assets.retirement) + liquidSurplus;
  const currentPassiveCapital = Number(profile.assets.financialInvestments) + liquidSurplus;
  const monthlySavingsCapacity = Number(summary.keyNumbers.monthlySavingsCapacity ?? 0);
  const projectedGrowthCapital = projectFutureValue({
    initialContribution: currentGrowthCapital,
    monthlyContribution: Math.max(monthlySavingsCapacity, 0),
    annualReturn: assumptions.annualGrowthRate,
    horizonYears,
  });
  const projectedPassiveCapital = projectFutureValue({
    initialContribution: currentPassiveCapital,
    monthlyContribution: Math.max(monthlySavingsCapacity, 0),
    annualReturn: assumptions.annualGrowthRate,
    horizonYears,
  });
  const projectedNetWorth = roundTo(
    monthlySavingsCapacity >= 0
      ? summary.keyNumbers.netWorth + (projectedGrowthCapital - currentGrowthCapital)
      : summary.keyNumbers.netWorth +
          (projectedGrowthCapital - currentGrowthCapital) +
          monthlySavingsCapacity * 12 * horizonYears,
    0,
  );
  const currentPassiveAnnual = roundTo(
    Number(profile.incomes.rentalNetMonthly) * 12 +
      currentPassiveCapital * assumptions.passiveYieldRate,
    0,
  );
  const projectedPassiveAnnual = roundTo(
    Number(profile.incomes.rentalNetMonthly) * 12 +
      projectedPassiveCapital * assumptions.passiveYieldRate,
    0,
  );

  return {
    horizonYears,
    summary:
      monthlySavingsCapacity >= 0
        ? `A rythme constant, votre patrimoine net pourrait tendre vers ${formatCurrency(projectedNetWorth)} sur ${horizonYears} ans, avec un potentiel de revenus passifs d'environ ${formatCurrency(projectedPassiveAnnual)} par an.`
        : `Sans redressement du budget, la trajectoire patrimoniale risque de rester contrainte malgre la croissance eventuelle des actifs financiers existants.`,
    assumptions: {
      annualGrowthRate: assumptions.annualGrowthRate,
      passiveYieldRate: assumptions.passiveYieldRate,
      monthlyContributionUsed: Math.max(monthlySavingsCapacity, 0),
      currentGrowthCapital,
      currentPassiveCapital,
    },
    wealth: {
      currentNetWorth: summary.keyNumbers.netWorth,
      projectedNetWorth,
      delta: roundTo(projectedNetWorth - summary.keyNumbers.netWorth, 0),
    },
    passiveIncome: {
      currentAnnual: currentPassiveAnnual,
      projectedAnnual: projectedPassiveAnnual,
      deltaAnnual: roundTo(projectedPassiveAnnual - currentPassiveAnnual, 0),
      currentMonthly: roundTo(currentPassiveAnnual / 12, 0),
      projectedMonthly: roundTo(projectedPassiveAnnual / 12, 0),
      deltaMonthly: roundTo((projectedPassiveAnnual - currentPassiveAnnual) / 12, 0),
    },
  };
}

function buildOpportunities({
  profile,
  summary,
  metricMap,
  scoreMap,
  recommendations,
  projection,
}) {
  const opportunities = [];
  const monthlySavingsCapacity = Number(summary.keyNumbers.monthlySavingsCapacity ?? 0);
  const liquidAssets = Number(metricMap.liquid_assets?.value ?? 0);
  const totalMonthlyOutflows = Number(metricMap.total_monthly_outflows?.value ?? 0);
  const emergencyTargetValue = totalMonthlyOutflows * profile.objectives.emergencyFundTargetMonths;
  const emergencyGap = Math.max(emergencyTargetValue - liquidAssets, 0);

  if (emergencyGap > 0 && monthlySavingsCapacity > 0) {
    opportunities.push({
      key: "emergency_fund_gap",
      priority: summary.keyNumbers.emergencyFundMonths < 1 ? "high" : "medium",
      title: "Transformer votre marge actuelle en reserve de securite",
      why:
        "Vous degagez deja un surplus mensuel. Le principal levier a court terme consiste a le convertir en vraie protection liquide.",
      upside: `A rythme constant, vous pourriez combler environ ${formatCurrency(emergencyGap)} de reserve manquante en ${estimateMonths(emergencyGap, monthlySavingsCapacity)}.`,
      firstMove:
        "Affecter automatiquement une partie fixe de la capacite d'epargne vers une poche de securite dediee.",
    });
  }

  if (monthlySavingsCapacity > 0 && scoreMap.investment_readiness_score?.value >= 60) {
    opportunities.push({
      key: "structured_investing",
      priority: "medium",
      title: "Structurer un moteur de croissance patrimoniale",
      why:
        "Le bilan montre une base suffisamment exploitable pour passer d'une epargne diffuse a une logique d'investissement plus lisible.",
      upside: `Sous les hypotheses retenues, votre poche patrimoniale pourrait tendre vers ${formatCurrency(projection.wealth.projectedNetWorth)} a horizon ${projection.horizonYears} ans.`,
      firstMove:
        "Definir un montant mensuel automatisable et choisir une enveloppe simple avant de complexifier la strategie.",
    });
  }

  if (summary.keyNumbers.debtRatio >= 0.25 && Number(metricMap.total_liabilities?.value ?? 0) > 0) {
    opportunities.push({
      key: "debt_relief",
      priority: summary.keyNumbers.debtRatio >= 0.35 ? "high" : "medium",
      title: "Retrouver de la souplesse en desserrant la contrainte de dette",
      why:
        "La dette absorbe deja une part notable des revenus et peut freiner les prochains arbitrages.",
      upside:
        "Chaque baisse de 100 EUR de mensualite redonne environ 1 200 EUR de marge par an au foyer.",
      firstMove:
        "Tester d'abord un scenario de remboursement anticipe ou de reduction de charge avant tout nouveau financement.",
    });
  }

  if (
    Number(metricMap.allocation_real_estate_share?.value ?? 0) >= 0.7 ||
    Number(metricMap.allocation_crypto_share?.value ?? 0) >= resolveCryptoThreshold(profile.riskProfile.level)
  ) {
    opportunities.push({
      key: "diversification_flow",
      priority: "medium",
      title: "Utiliser les prochains flux pour mieux diversifier le patrimoine",
      why:
        "La structure patrimoniale actuelle semble concentree. Les futurs flux d'epargne peuvent corriger cela progressivement sans arbitrage brutal.",
      upside:
        "Une diversification progressive peut rendre la trajectoire plus robuste sans bouleverser l'existant.",
      firstMove:
        "Orienter les nouveaux flux d'epargne vers les poches aujourd'hui les moins representees plutot que renforcer automatiquement la poche dominante.",
    });
  }

  if (
    recommendations.some((recommendation) => recommendation.key === "stabilize_budget") &&
    monthlySavingsCapacity >= 0 &&
    Number(metricMap.target_monthly_savings_gap?.value ?? 0) < 0
  ) {
    opportunities.push({
      key: "savings_discipline",
      priority: "medium",
      title: "Rendre l'effort d'epargne vraiment visible",
      why:
        "Le budget n'est pas en crise, mais l'epargne degagee reste encore insuffisante au regard des objectifs declares.",
      upside:
        `Chaque ${formatCurrency(Math.abs(metricMap.target_monthly_savings_gap.value))} regagne par mois accelere directement la trajectoire patrimoniale.`,
      firstMove:
        "Automatiser l'epargne des le debut de mois pour rendre l'objectif plus concret et plus stable.",
    });
  }

  return opportunities
    .sort(sortOpportunities)
    .slice(0, 4);
}

function buildGlobalScoreSummary({ value, components }) {
  const strongestComponent = components.reduce((best, current) =>
    current.value > best.value ? current : best,
  );
  const weakestComponent = components.reduce((worst, current) =>
    current.value < worst.value ? current : worst,
  );

  return `Score global ${roundTo(value, 0)}/100, tire vers le haut par '${strongestComponent.title}' et freine surtout par '${weakestComponent.title}'.`;
}

function resolveGlobalBand(value) {
  if (value < 45) {
    return "fragile";
  }

  if (value < 65) {
    return "a_consolider";
  }

  if (value < 80) {
    return "equilibre";
  }

  return "solide";
}

function resolveAssumptions(riskLevel) {
  return PROFILE_ASSUMPTIONS[riskLevel] ?? PROFILE_ASSUMPTIONS.balanced;
}

function resolveCryptoThreshold(riskLevel) {
  switch (riskLevel) {
    case "prudent":
      return 0.05;
    case "dynamic":
      return 0.2;
    default:
      return 0.1;
  }
}

function sortOpportunities(left, right) {
  const priorityDelta = priorityRank(left.priority) - priorityRank(right.priority);

  if (priorityDelta !== 0) {
    return priorityDelta;
  }

  return left.title.localeCompare(right.title, "fr");
}

function priorityRank(priority) {
  switch (priority) {
    case "high":
      return 0;
    case "medium":
      return 1;
    default:
      return 2;
  }
}

function normalizeHigher({ value, badAtOrBelow, goodAtOrAbove }) {
  if (value <= badAtOrBelow) {
    return 0;
  }

  if (value >= goodAtOrAbove) {
    return 100;
  }

  return ((value - badAtOrBelow) / (goodAtOrAbove - badAtOrBelow)) * 100;
}

function projectFutureValue({ initialContribution, monthlyContribution, annualReturn, horizonYears }) {
  const months = horizonYears * 12;
  const monthlyRate = annualReturn / 12;

  if (monthlyRate === 0) {
    return roundTo(initialContribution + monthlyContribution * months, 0);
  }

  const initialGrowth = initialContribution * (1 + annualReturn) ** horizonYears;
  const annuity = monthlyContribution * (((1 + monthlyRate) ** months - 1) / monthlyRate);

  return roundTo(initialGrowth + annuity, 0);
}

function estimateMonths(target, monthlyContribution) {
  if (monthlyContribution <= 0) {
    return "un delai indetermine sans surplus mensuel";
  }

  const months = Math.ceil(target / monthlyContribution);
  return `${months} mois environ`;
}

function indexByKey(items) {
  return Object.fromEntries(items.map((item) => [item.key, item]));
}

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

function roundTo(value, decimals) {
  const factor = 10 ** decimals;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

function formatCurrency(value) {
  return `${Math.round(Number(value) || 0).toLocaleString("fr-FR")} EUR`;
}

function formatPercent(value) {
  return `${roundTo((Number(value) || 0) * 100, 1).toLocaleString("fr-FR")} %`;
}
