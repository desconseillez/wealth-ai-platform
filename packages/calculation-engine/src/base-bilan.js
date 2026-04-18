const ENGINE_VERSION = "bilan-v1";

export function calculateBaseBilan(profile) {
  const totals = computeTotals(profile);
  const allocation = computeAssetAllocation(profile.assets, totals.totalAssets);

  const metrics = [
    createMetric({
      key: "total_monthly_income",
      label: "Revenus mensuels totaux",
      category: "budget",
      unit: "eur",
      value: totals.totalMonthlyIncome,
      formulaRef: "sum(incomes.*)",
      explanation: "Somme de tous les revenus nets mensuels declares.",
      inputs: profile.incomes,
    }),
    createMetric({
      key: "total_monthly_expenses_excluding_debt",
      label: "Charges mensuelles hors dettes",
      category: "budget",
      unit: "eur",
      value: totals.totalMonthlyExpensesExcludingDebt,
      formulaRef: "sum(expenses.*)",
      explanation: "Somme des charges mensuelles hors mensualites de dettes.",
      inputs: profile.expenses,
    }),
    createMetric({
      key: "total_monthly_debt_payments",
      label: "Mensualites de dettes",
      category: "debt",
      unit: "eur",
      value: totals.totalMonthlyDebtPayments,
      formulaRef: "mortgagePaymentMonthly + consumerDebtPaymentMonthly + otherDebtPaymentMonthly",
      explanation: "Somme des mensualites de dettes declarees.",
      inputs: {
        mortgagePaymentMonthly: profile.liabilities.mortgagePaymentMonthly,
        consumerDebtPaymentMonthly: profile.liabilities.consumerDebtPaymentMonthly,
        otherDebtPaymentMonthly: profile.liabilities.otherDebtPaymentMonthly,
      },
    }),
    createMetric({
      key: "total_monthly_outflows",
      label: "Sorties mensuelles totales",
      category: "budget",
      unit: "eur",
      value: totals.totalMonthlyOutflows,
      formulaRef: "total_monthly_expenses_excluding_debt + total_monthly_debt_payments",
      explanation: "Charges mensuelles totales, dettes comprises.",
      inputs: {
        totalMonthlyExpensesExcludingDebt: totals.totalMonthlyExpensesExcludingDebt,
        totalMonthlyDebtPayments: totals.totalMonthlyDebtPayments,
      },
    }),
    createMetric({
      key: "monthly_savings_capacity",
      label: "Capacite d'epargne mensuelle",
      category: "budget",
      unit: "eur",
      value: totals.monthlySavingsCapacity,
      formulaRef: "total_monthly_income - total_monthly_outflows",
      explanation: "Montant mensuel disponible une fois toutes les sorties payees.",
      inputs: {
        totalMonthlyIncome: totals.totalMonthlyIncome,
        totalMonthlyOutflows: totals.totalMonthlyOutflows,
      },
    }),
    createMetric({
      key: "monthly_savings_rate",
      label: "Taux d'epargne mensuel",
      category: "budget",
      unit: "ratio",
      value: totals.monthlySavingsRate,
      formulaRef: "monthly_savings_capacity / total_monthly_income",
      explanation: "Part des revenus mensuels conservee apres toutes les sorties.",
      inputs: {
        monthlySavingsCapacity: totals.monthlySavingsCapacity,
        totalMonthlyIncome: totals.totalMonthlyIncome,
      },
    }),
    createMetric({
      key: "target_monthly_savings_gap",
      label: "Ecart a l'objectif d'epargne",
      category: "budget",
      unit: "eur",
      value: totals.targetMonthlySavingsGap,
      formulaRef: "monthly_savings_capacity - profile.objectives.targetMonthlySavings",
      explanation:
        "Ecart entre la capacite d'epargne actuelle et l'objectif mensuel declare.",
      inputs: {
        monthlySavingsCapacity: totals.monthlySavingsCapacity,
        targetMonthlySavings: profile.objectives.targetMonthlySavings,
      },
    }),
    createMetric({
      key: "debt_ratio",
      label: "Taux d'endettement",
      category: "debt",
      unit: "ratio",
      value: totals.debtRatio,
      formulaRef: "total_monthly_debt_payments / total_monthly_income",
      explanation: "Part des revenus absorbee par les mensualites de dettes.",
      inputs: {
        totalMonthlyDebtPayments: totals.totalMonthlyDebtPayments,
        totalMonthlyIncome: totals.totalMonthlyIncome,
      },
    }),
    createMetric({
      key: "essential_monthly_expenses",
      label: "Charges essentielles mensuelles",
      category: "budget",
      unit: "eur",
      value: totals.essentialMonthlyExpenses,
      formulaRef:
        "housingMonthly + livingMonthly + insuranceMonthly + transportMonthly + educationMonthly + taxesMonthly",
      explanation: "Charges essentielles retenues dans le cadre du MVP.",
      inputs: {
        housingMonthly: profile.expenses.housingMonthly,
        livingMonthly: profile.expenses.livingMonthly,
        insuranceMonthly: profile.expenses.insuranceMonthly,
        transportMonthly: profile.expenses.transportMonthly,
        educationMonthly: profile.expenses.educationMonthly,
        taxesMonthly: profile.expenses.taxesMonthly,
      },
    }),
    createMetric({
      key: "residual_income_after_debt",
      label: "Revenu residuel apres dettes",
      category: "debt",
      unit: "eur",
      value: totals.residualIncomeAfterDebt,
      formulaRef: "total_monthly_income - total_monthly_debt_payments",
      explanation: "Revenu disponible apres paiement des mensualites de dettes.",
      inputs: {
        totalMonthlyIncome: totals.totalMonthlyIncome,
        totalMonthlyDebtPayments: totals.totalMonthlyDebtPayments,
      },
    }),
    createMetric({
      key: "living_remainder",
      label: "Reste a vivre",
      category: "budget",
      unit: "eur",
      value: totals.livingRemainder,
      formulaRef: "total_monthly_income - total_monthly_debt_payments - essential_monthly_expenses",
      explanation: "Montant restant apres dettes et charges essentielles.",
      inputs: {
        totalMonthlyIncome: totals.totalMonthlyIncome,
        totalMonthlyDebtPayments: totals.totalMonthlyDebtPayments,
        essentialMonthlyExpenses: totals.essentialMonthlyExpenses,
      },
    }),
    createMetric({
      key: "total_assets",
      label: "Actifs totaux",
      category: "wealth",
      unit: "eur",
      value: totals.totalAssets,
      formulaRef: "sum(assets.*)",
      explanation: "Somme des actifs declares.",
      inputs: profile.assets,
    }),
    createMetric({
      key: "total_liabilities",
      label: "Passifs totaux",
      category: "wealth",
      unit: "eur",
      value: totals.totalLiabilities,
      formulaRef: "mortgageBalance + consumerDebtBalance + otherDebtBalance",
      explanation: "Somme des encours de dettes declares.",
      inputs: {
        mortgageBalance: profile.liabilities.mortgageBalance,
        consumerDebtBalance: profile.liabilities.consumerDebtBalance,
        otherDebtBalance: profile.liabilities.otherDebtBalance,
      },
    }),
    createMetric({
      key: "net_worth",
      label: "Patrimoine net",
      category: "wealth",
      unit: "eur",
      value: totals.netWorth,
      formulaRef: "total_assets - total_liabilities",
      explanation: "Valeur nette du patrimoine apres deduction des passifs.",
      inputs: {
        totalAssets: totals.totalAssets,
        totalLiabilities: totals.totalLiabilities,
      },
    }),
    createMetric({
      key: "liquid_assets",
      label: "Actifs liquides",
      category: "liquidity",
      unit: "eur",
      value: totals.liquidAssets,
      formulaRef: "checkingBuffer + cashSavings",
      explanation: "Actifs immediatement mobilisables retenus pour la reserve de securite.",
      inputs: {
        checkingBuffer: profile.assets.checkingBuffer,
        cashSavings: profile.assets.cashSavings,
      },
    }),
    createMetric({
      key: "emergency_fund_months",
      label: "Reserve de securite en mois",
      category: "liquidity",
      unit: "months",
      value: totals.emergencyFundMonths,
      formulaRef: "liquid_assets / total_monthly_outflows",
      explanation: "Nombre de mois de sorties courantes couverts par les actifs liquides.",
      inputs: {
        liquidAssets: totals.liquidAssets,
        totalMonthlyOutflows: totals.totalMonthlyOutflows,
      },
    }),
    createMetric({
      key: "asset_allocation",
      label: "Allocation patrimoniale",
      category: "allocation",
      unit: "breakdown",
      value: allocation,
      formulaRef: "each_asset_bucket / total_assets",
      explanation: "Repartition du patrimoine par grandes classes d'actifs.",
      inputs: profile.assets,
    }),
    ...buildAllocationShareMetrics(profile.assets, totals.totalAssets, allocation),
  ];

  const analysis = buildAnalysis({ profile, metrics, totals, allocation });
  const summary = buildSummary({ metrics, analysis });
  const restitution = buildRestitution({ metrics, analysis, profile });

  return {
    engineVersion: ENGINE_VERSION,
    inputFingerprint: null,
    summary,
    metrics,
    analysis,
    restitution,
  };
}

function computeTotals(profile) {
  const totalMonthlyIncome = sumValues(profile.incomes);
  const totalMonthlyExpensesExcludingDebt = sumValues(profile.expenses);
  const totalMonthlyDebtPayments =
    profile.liabilities.mortgagePaymentMonthly +
    profile.liabilities.consumerDebtPaymentMonthly +
    profile.liabilities.otherDebtPaymentMonthly;
  const totalMonthlyOutflows = totalMonthlyExpensesExcludingDebt + totalMonthlyDebtPayments;
  const monthlySavingsCapacity = totalMonthlyIncome - totalMonthlyOutflows;
  const monthlySavingsRate = safeDivide(monthlySavingsCapacity, totalMonthlyIncome);
  const targetMonthlySavingsGap = monthlySavingsCapacity - profile.objectives.targetMonthlySavings;
  const debtRatio = safeDivide(totalMonthlyDebtPayments, totalMonthlyIncome);
  const essentialMonthlyExpenses =
    profile.expenses.housingMonthly +
    profile.expenses.livingMonthly +
    profile.expenses.insuranceMonthly +
    profile.expenses.transportMonthly +
    profile.expenses.educationMonthly +
    profile.expenses.taxesMonthly;
  const residualIncomeAfterDebt = totalMonthlyIncome - totalMonthlyDebtPayments;
  const livingRemainder = totalMonthlyIncome - totalMonthlyDebtPayments - essentialMonthlyExpenses;
  const totalAssets = sumValues(profile.assets);
  const totalLiabilities =
    profile.liabilities.mortgageBalance +
    profile.liabilities.consumerDebtBalance +
    profile.liabilities.otherDebtBalance;
  const netWorth = totalAssets - totalLiabilities;
  const liquidAssets = profile.assets.checkingBuffer + profile.assets.cashSavings;
  const emergencyFundMonths = safeDivide(liquidAssets, totalMonthlyOutflows);

  return {
    totalMonthlyIncome: roundTo(totalMonthlyIncome, 2),
    totalMonthlyExpensesExcludingDebt: roundTo(totalMonthlyExpensesExcludingDebt, 2),
    totalMonthlyDebtPayments: roundTo(totalMonthlyDebtPayments, 2),
    totalMonthlyOutflows: roundTo(totalMonthlyOutflows, 2),
    monthlySavingsCapacity: roundTo(monthlySavingsCapacity, 2),
    monthlySavingsRate: roundTo(monthlySavingsRate, 4),
    targetMonthlySavingsGap: roundTo(targetMonthlySavingsGap, 2),
    debtRatio: roundTo(debtRatio, 4),
    essentialMonthlyExpenses: roundTo(essentialMonthlyExpenses, 2),
    residualIncomeAfterDebt: roundTo(residualIncomeAfterDebt, 2),
    livingRemainder: roundTo(livingRemainder, 2),
    totalAssets: roundTo(totalAssets, 2),
    totalLiabilities: roundTo(totalLiabilities, 2),
    netWorth: roundTo(netWorth, 2),
    liquidAssets: roundTo(liquidAssets, 2),
    emergencyFundMonths: roundTo(emergencyFundMonths, 2),
  };
}

function computeAssetAllocation(assets, totalAssets) {
  return {
    liquid: roundTo(safeDivide(assets.checkingBuffer + assets.cashSavings, totalAssets), 4),
    financial: roundTo(safeDivide(assets.financialInvestments, totalAssets), 4),
    retirement: roundTo(safeDivide(assets.retirement, totalAssets), 4),
    realEstate: roundTo(safeDivide(assets.realEstate, totalAssets), 4),
    crypto: roundTo(safeDivide(assets.crypto, totalAssets), 4),
    business: roundTo(safeDivide(assets.businessEquity, totalAssets), 4),
    other: roundTo(safeDivide(assets.otherAssets, totalAssets), 4),
  };
}

function buildAllocationShareMetrics(assets, totalAssets, allocation) {
  return [
    createMetric({
      key: "allocation_liquid_share",
      label: "Part liquide du patrimoine",
      category: "allocation",
      unit: "ratio",
      value: allocation.liquid,
      formulaRef: "(checkingBuffer + cashSavings) / total_assets",
      explanation: "Part du patrimoine conservee en actifs liquides.",
      inputs: {
        checkingBuffer: assets.checkingBuffer,
        cashSavings: assets.cashSavings,
        totalAssets,
      },
    }),
    createMetric({
      key: "allocation_financial_share",
      label: "Part financiere du patrimoine",
      category: "allocation",
      unit: "ratio",
      value: allocation.financial,
      formulaRef: "financialInvestments / total_assets",
      explanation: "Part du patrimoine investie en placements financiers.",
      inputs: {
        financialInvestments: assets.financialInvestments,
        totalAssets,
      },
    }),
    createMetric({
      key: "allocation_retirement_share",
      label: "Part retraite du patrimoine",
      category: "allocation",
      unit: "ratio",
      value: allocation.retirement,
      formulaRef: "retirement / total_assets",
      explanation: "Part du patrimoine immobilisee dans les dispositifs retraite.",
      inputs: {
        retirement: assets.retirement,
        totalAssets,
      },
    }),
    createMetric({
      key: "allocation_real_estate_share",
      label: "Part immobiliere du patrimoine",
      category: "allocation",
      unit: "ratio",
      value: allocation.realEstate,
      formulaRef: "realEstate / total_assets",
      explanation: "Part du patrimoine investie en immobilier.",
      inputs: {
        realEstate: assets.realEstate,
        totalAssets,
      },
    }),
    createMetric({
      key: "allocation_crypto_share",
      label: "Part crypto du patrimoine",
      category: "allocation",
      unit: "ratio",
      value: allocation.crypto,
      formulaRef: "crypto / total_assets",
      explanation: "Part du patrimoine exposee aux crypto-actifs.",
      inputs: {
        crypto: assets.crypto,
        totalAssets,
      },
    }),
    createMetric({
      key: "allocation_business_share",
      label: "Part professionnelle du patrimoine",
      category: "allocation",
      unit: "ratio",
      value: allocation.business,
      formulaRef: "businessEquity / total_assets",
      explanation: "Part du patrimoine liee a l'activite professionnelle.",
      inputs: {
        businessEquity: assets.businessEquity,
        totalAssets,
      },
    }),
    createMetric({
      key: "allocation_other_share",
      label: "Part autres actifs du patrimoine",
      category: "allocation",
      unit: "ratio",
      value: allocation.other,
      formulaRef: "otherAssets / total_assets",
      explanation: "Part du patrimoine logee dans les autres actifs declares.",
      inputs: {
        otherAssets: assets.otherAssets,
        totalAssets,
      },
    }),
  ];
}

function buildAnalysis({ profile, metrics, totals, allocation }) {
  const watchpoints = [];
  const strengths = [];
  const focusAreas = [];

  if (totals.monthlySavingsCapacity < 0) {
    watchpoints.push(
      createInsight({
        key: "budget_deficit",
        severity: "high",
        title: "Budget mensuel negatif",
        explanation:
          "Les sorties mensuelles depassent les revenus declares. La stabilisation du budget est prioritaire.",
        evidence: ["monthly_savings_capacity", "total_monthly_outflows", "total_monthly_income"],
      }),
    );
    focusAreas.push("retablir une capacite d'epargne positive");
  } else if (totals.monthlySavingsRate < 0.05) {
    watchpoints.push(
      createInsight({
        key: "low_savings_rate",
        severity: "medium",
        title: "Capacite d'epargne faible",
        explanation:
          "Le budget reste positif mais la marge mensuelle disponible est encore trop reduite pour absorber des aleas ou preparer de nouveaux projets.",
        evidence: ["monthly_savings_capacity", "monthly_savings_rate"],
      }),
    );
    focusAreas.push("augmenter la marge budgetaire mensuelle");
  } else if (totals.monthlySavingsRate >= 0.15) {
    strengths.push(
      createInsight({
        key: "healthy_savings_rate",
        severity: "low",
        title: "Capacite d'epargne confortable",
        explanation:
          "Le budget laisse une marge mensuelle appreciable, ce qui facilite la constitution d'une reserve ou la preparation d'investissements.",
        evidence: ["monthly_savings_capacity", "monthly_savings_rate"],
      }),
    );
  }

  if (totals.debtRatio >= 0.35) {
    watchpoints.push(
      createInsight({
        key: "high_debt_ratio",
        severity: "high",
        title: "Endettement eleve",
        explanation:
          "La part des revenus absorbee par les mensualites de dettes est elevee dans le cadre du MVP et peut limiter la flexibilite du foyer.",
        evidence: ["debt_ratio", "total_monthly_debt_payments", "total_monthly_income"],
      }),
    );
    focusAreas.push("reduire la pression d'endettement");
  } else if (totals.debtRatio >= 0.25) {
    watchpoints.push(
      createInsight({
        key: "medium_debt_ratio",
        severity: "medium",
        title: "Endettement a surveiller",
        explanation:
          "Le niveau d'endettement reste gerable mais reduit deja la souplesse budgetaire du foyer.",
        evidence: ["debt_ratio", "total_monthly_debt_payments"],
      }),
    );
  } else {
    strengths.push(
      createInsight({
        key: "contained_debt_ratio",
        severity: "low",
        title: "Endettement contenu",
        explanation:
          "Les mensualites de dettes representent une part limitee des revenus declares.",
        evidence: ["debt_ratio", "total_monthly_debt_payments"],
      }),
    );
  }

  if (totals.emergencyFundMonths < 1) {
    watchpoints.push(
      createInsight({
        key: "critical_emergency_fund",
        severity: "high",
        title: "Reserve de securite critique",
        explanation:
          "Les actifs liquides couvrent moins d'un mois de sorties. Le foyer reste vulnerable au moindre alea.",
        evidence: ["emergency_fund_months", "liquid_assets", "total_monthly_outflows"],
      }),
    );
    focusAreas.push("reconstituer un matelas de securite");
  } else if (totals.emergencyFundMonths < profile.objectives.emergencyFundTargetMonths) {
    watchpoints.push(
      createInsight({
        key: "insufficient_emergency_fund",
        severity: "medium",
        title: "Reserve de securite a consolider",
        explanation:
          "Le foyer dispose d'une reserve, mais encore inferieure a l'objectif declare.",
        evidence: ["emergency_fund_months", "liquid_assets"],
      }),
    );
    focusAreas.push("construire la reserve cible");
  } else {
    strengths.push(
      createInsight({
        key: "aligned_emergency_fund",
        severity: "low",
        title: "Reserve de securite coherente",
        explanation:
          "Les actifs liquides couvrent l'objectif de reserve declare pour le foyer.",
        evidence: ["emergency_fund_months", "liquid_assets"],
      }),
    );
  }

  const concentration = findDominantAllocationBucket(allocation);

  if (concentration !== null && concentration.share >= 0.7) {
    watchpoints.push(
      createInsight({
        key: "asset_concentration",
        severity: "medium",
        title: "Patrimoine concentre",
        explanation:
          `Une part importante du patrimoine est concentree sur la classe '${concentration.bucket}', ce qui peut reduire la diversification globale.`,
        evidence: ["asset_allocation", "total_assets"],
      }),
    );
    focusAreas.push("mieux equilibrer la structure patrimoniale");
  }

  if (allocation.crypto > 0.1) {
    watchpoints.push(
      createInsight({
        key: "crypto_share_watchpoint",
        severity: "medium",
        title: "Poche crypto a surveiller",
        explanation:
          "La part de crypto du patrimoine depasse le seuil de vigilance retenu pour le MVP.",
        evidence: ["asset_allocation"],
      }),
    );
  }

  const globalStatus = resolveGlobalStatus({ watchpoints, strengths });
  const headline = buildHeadline(globalStatus);

  return {
    globalStatus,
    headline,
    strengths,
    watchpoints,
    focusAreas: [...new Set(focusAreas)],
    assumptions: [
      "Les revenus et charges saisis sont interpretes comme des montants nets mensuels.",
      "Le moteur v1 n'integre pas encore les specificites fiscales fines ni les variations saisonnieres.",
      "Les dettes sont analysees de maniere agregee a partir des encours et des mensualites declarees.",
    ],
  };
}

function buildSummary({ metrics, analysis }) {
  const metricMap = indexMetrics(metrics);

  return {
    globalStatus: analysis.globalStatus,
    headline: analysis.headline,
    keyNumbers: {
      netWorth: metricMap.net_worth.value,
      monthlyIncome: metricMap.total_monthly_income.value,
      monthlyOutflows: metricMap.total_monthly_outflows.value,
      monthlySavingsCapacity: metricMap.monthly_savings_capacity.value,
      debtRatio: metricMap.debt_ratio.value,
      livingRemainder: metricMap.living_remainder.value,
      emergencyFundMonths: metricMap.emergency_fund_months.value,
    },
  };
}

function buildRestitution({ metrics, analysis, profile }) {
  const metricMap = indexMetrics(metrics);
  const targetMonthlySavings = profile.objectives.targetMonthlySavings;

  return {
    cards: [
      {
        key: "budget",
        title: "Budget mensuel",
        status: resolveBudgetCardStatus(metricMap.monthly_savings_capacity.value),
        value: metricMap.monthly_savings_capacity.value,
        valueLabel: formatCurrency(metricMap.monthly_savings_capacity.value),
        explanation:
          targetMonthlySavings > 0
            ? `Capacite d'epargne actuelle comparee a un objectif de ${formatCurrency(targetMonthlySavings)}.`
            : "Capacite d'epargne actuelle une fois toutes les sorties mensuelles payees.",
      },
      {
        key: "debt",
        title: "Endettement",
        status: resolveDebtCardStatus(metricMap.debt_ratio.value),
        value: metricMap.debt_ratio.value,
        valueLabel: formatPercent(metricMap.debt_ratio.value),
        explanation: "Part des revenus mensuels absorbee par les mensualites de dettes.",
      },
      {
        key: "liquidity",
        title: "Matelas de securite",
        status: resolveLiquidityCardStatus(metricMap.emergency_fund_months.value),
        value: metricMap.emergency_fund_months.value,
        valueLabel: `${metricMap.emergency_fund_months.value} mois`,
        explanation: "Nombre de mois de sorties courantes couverts par les actifs liquides.",
      },
      {
        key: "wealth",
        title: "Patrimoine net",
        status: analysis.globalStatus === "fragile" ? "warning" : "info",
        value: metricMap.net_worth.value,
        valueLabel: formatCurrency(metricMap.net_worth.value),
        explanation: "Valeur nette du patrimoine apres deduction des passifs declares.",
      },
    ],
  };
}

function createMetric({ key, label, category, unit, value, formulaRef, explanation, inputs }) {
  return {
    key,
    label,
    category,
    unit,
    value,
    formulaRef,
    explanation,
    inputs,
  };
}

function createInsight({ key, severity, title, explanation, evidence }) {
  return {
    key,
    severity,
    title,
    explanation,
    evidence,
  };
}

function sumValues(value) {
  return Object.values(value).reduce((sum, current) => sum + Number(current ?? 0), 0);
}

function safeDivide(numerator, denominator) {
  if (!Number.isFinite(numerator) || !Number.isFinite(denominator) || denominator === 0) {
    return 0;
  }

  return numerator / denominator;
}

function roundTo(value, decimals) {
  const factor = 10 ** decimals;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

function indexMetrics(metrics) {
  return Object.fromEntries(metrics.map((metric) => [metric.key, metric]));
}

function findDominantAllocationBucket(allocation) {
  const entries = Object.entries(allocation);

  if (entries.length === 0) {
    return null;
  }

  const [bucket, share] = entries.reduce((currentMax, currentEntry) =>
    currentEntry[1] > currentMax[1] ? currentEntry : currentMax,
  );

  if (share <= 0) {
    return null;
  }

  return { bucket, share };
}

function resolveGlobalStatus({ watchpoints, strengths }) {
  if (watchpoints.some((item) => item.severity === "high")) {
    return "fragile";
  }

  if (watchpoints.length >= 2 || watchpoints.some((item) => item.severity === "medium")) {
    return "a_consolider";
  }

  if (strengths.length >= 2) {
    return "solide";
  }

  return "equilibre";
}

function buildHeadline(globalStatus) {
  switch (globalStatus) {
    case "fragile":
      return "La situation budgetaire et patrimoniale doit d'abord etre stabilisee.";
    case "a_consolider":
      return "La base est exploitable mais plusieurs points meritent d'etre consolides.";
    case "solide":
      return "La base budgetaire et patrimoniale parait saine pour avancer sereinement.";
    default:
      return "La situation parait globalement equilibree avec quelques points de vigilance limites.";
  }
}

function resolveBudgetCardStatus(monthlySavingsCapacity) {
  if (monthlySavingsCapacity < 0) {
    return "warning";
  }

  if (monthlySavingsCapacity === 0) {
    return "neutral";
  }

  return "positive";
}

function resolveDebtCardStatus(debtRatio) {
  if (debtRatio >= 0.35) {
    return "warning";
  }

  if (debtRatio >= 0.25) {
    return "neutral";
  }

  return "positive";
}

function resolveLiquidityCardStatus(emergencyFundMonths) {
  if (emergencyFundMonths < 1) {
    return "warning";
  }

  if (emergencyFundMonths < 3) {
    return "neutral";
  }

  return "positive";
}

function formatCurrency(value) {
  return `${Math.round(value).toLocaleString("fr-FR")} EUR`;
}

function formatPercent(value) {
  return `${roundTo(value * 100, 1).toLocaleString("fr-FR")} %`;
}
