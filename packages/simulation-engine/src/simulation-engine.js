import { simulationCatalog } from "#config/simulations/scenario-catalog.js";
import { buildDecisionGuide } from "#sim/decision-guide.js";

const ENGINE_VERSION = "simulation-v1";
const COMPARISON_METRIC_KEYS = [
  "monthly_savings_capacity",
  "debt_ratio",
  "living_remainder",
  "emergency_fund_months",
  "net_worth",
];

const DEFAULT_ENVELOPE_RETURNS = {
  pea: {
    prudent: 0.035,
    balanced: 0.05,
    dynamic: 0.065,
  },
  life_insurance: {
    prudent: 0.025,
    balanced: 0.04,
    dynamic: 0.05,
  },
};

export function runSimulation({ scenarioKey, profile, baseBilan, inputs = {}, evaluateProfile }) {
  const scenario = getScenarioDefinition(scenarioKey);
  let rawResult;

  switch (scenarioKey) {
    case "expense_reduction":
      rawResult = runExpenseReductionScenario({
        profile,
        baseBilan,
        inputs,
        evaluateProfile,
      });
      break;
    case "prepayment_vs_investment":
      rawResult = runPrepaymentVsInvestmentScenario({
        profile,
        baseBilan,
        inputs,
        evaluateProfile,
      });
      break;
    case "pea_vs_life_insurance":
      rawResult = runPeaVsLifeInsuranceScenario({
        profile,
        baseBilan,
        inputs,
        evaluateProfile,
      });
      break;
    default:
      throw new Error(`Unsupported simulation scenario '${scenarioKey}'.`);
  }

  return buildEnvelope({
    scenario,
    profile,
    baseBilan,
    result: rawResult,
  });
}

function buildEnvelope({ scenario, profile, baseBilan, result }) {
  const guide = buildDecisionGuide({
    scenarioKey: scenario.key,
    profile,
    baseBilan,
    inputs: result.inputs,
    assumptions: result.assumptions,
    summary: result.summary,
    options: result.result.options,
  });

  return {
    engineVersion: ENGINE_VERSION,
    scenarioKey: scenario.key,
    label: scenario.label,
    description: scenario.description,
    scenarioType: scenario.type,
    assumptions: result.assumptions,
    inputs: result.inputs,
    summary: {
      ...result.summary,
      recommendedOptionKey: guide.decisionGuide.recommendedOption.key,
      recommendedOptionLabel: guide.decisionGuide.recommendedOption.label,
    },
    result: {
      ...result.result,
      options: guide.options,
      decisionGuide: guide.decisionGuide,
      pedagogy: guide.pedagogy,
    },
  };
}

function runExpenseReductionScenario({ profile, baseBilan, inputs, evaluateProfile }) {
  const expenseField = inputs.expenseField ?? "otherMonthly";
  const monthlyReduction = ensurePositiveNumber(inputs.monthlyReduction, "monthlyReduction");

  if (!(expenseField in profile.expenses)) {
    throw new Error(`Unknown expenseField '${expenseField}' for expense_reduction.`);
  }

  const simulationProfile = structuredClone(profile);
  const currentValue = simulationProfile.expenses[expenseField];
  const appliedReduction = Math.min(currentValue, monthlyReduction);
  simulationProfile.expenses[expenseField] = roundTo(currentValue - appliedReduction, 2);
  const simulatedBilan = evaluateProfile(simulationProfile);
  const comparison = buildBilanComparison(baseBilan, simulatedBilan);

  return {
    inputs: {
      expenseField,
      monthlyReduction,
      appliedReduction,
    },
    assumptions: [
      "La reduction de charges s'applique immediatement et integralement sur le poste cible.",
      "Le reste du profil patrimonial demeure inchange sur la simulation.",
    ],
    summary: {
      headline:
        `Une reduction de ${formatCurrency(appliedReduction)} sur '${expenseField}' ` +
        `ameliore la capacite d'epargne de ${formatCurrency(comparison.metricMap.monthly_savings_capacity.delta)}.`,
      decisionHint:
        comparison.metricMap.monthly_savings_capacity.delta > 0
          ? "La baisse de charges redonne de la marge budgetaire a court terme."
          : "Le scenario ne modifie pas significativement la marge budgetaire.",
    },
    result: {
      options: [
        {
          key: "reduced_expense",
          label: "Apres reduction de charges",
          bilan: simulatedBilan,
          comparison,
        },
      ],
    },
  };
}

function runPrepaymentVsInvestmentScenario({ profile, baseBilan, inputs, evaluateProfile }) {
  const availableCapital = ensurePositiveNumber(inputs.availableCapital, "availableCapital");
  const horizonYears = ensurePositiveNumber(inputs.horizonYears ?? 5, "horizonYears");
  const targetDebt = resolveTargetDebt(profile, inputs.targetDebt);
  const liquidAssets = profile.assets.checkingBuffer + profile.assets.cashSavings;
  const usableCapital = Math.min(availableCapital, liquidAssets, targetDebt.balance);

  if (usableCapital <= 0) {
    throw new Error("No usable capital is available for this prepayment simulation.");
  }

  const prepaymentProfile = structuredClone(profile);
  consumeLiquidAssets(prepaymentProfile.assets, usableCapital);
  reduceDebt(prepaymentProfile.liabilities, targetDebt.key, usableCapital);
  const prepaymentBilan = evaluateProfile(prepaymentProfile);
  const prepaymentComparison = buildBilanComparison(baseBilan, prepaymentBilan);
  const previousPayment = targetDebt.payment;
  const nextPayment = getDebtPayment(prepaymentProfile.liabilities, targetDebt.key);
  const monthlyPaymentSaved = roundTo(previousPayment - nextPayment, 2);

  const investmentProfile = structuredClone(profile);
  consumeLiquidAssets(investmentProfile.assets, usableCapital);
  investmentProfile.assets.financialInvestments = roundTo(
    investmentProfile.assets.financialInvestments + usableCapital,
    2,
  );
  const investmentBilan = evaluateProfile(investmentProfile);
  const investmentComparison = buildBilanComparison(baseBilan, investmentBilan);
  const expectedAnnualReturn =
    inputs.expectedAnnualReturn === undefined
      ? DEFAULT_ENVELOPE_RETURNS.pea[profile.riskProfile.level]
      : ensureNonNegativeNumber(inputs.expectedAnnualReturn, "expectedAnnualReturn");
  const projectedFutureValue = projectFutureValue({
    initialContribution: usableCapital,
    monthlyContribution: 0,
    annualReturn: expectedAnnualReturn,
    horizonYears,
  });

  return {
    inputs: {
      availableCapital,
      usableCapital,
      horizonYears,
      targetDebt: targetDebt.key,
      expectedAnnualReturn,
    },
    assumptions: [
      "Le remboursement anticipe reduit proportionnellement la mensualite associee a la dette ciblee.",
      "L'option investissement conserve le meme budget courant et projette une capitalisation simple du capital place.",
      "Aucune fiscalite, penalite de remboursement ou frais de produit n'est integre en v1.",
    ],
    summary: {
      headline:
        `Avec ${formatCurrency(usableCapital)}, le remboursement anticipe libere ` +
        `${formatCurrency(monthlyPaymentSaved)} par mois, tandis que l'investissement ` +
        `projette ${formatCurrency(projectedFutureValue)} a ${horizonYears} ans.`,
      decisionHint:
        monthlyPaymentSaved > 0
          ? "Le prepayment agit surtout sur le budget courant; l'investissement agit surtout sur la valeur future."
          : "L'interet du scenario repose surtout sur la comparaison de valeur future.",
    },
    result: {
      options: [
        {
          key: "prepayment",
          label: "Remboursement anticipe partiel",
          bilan: prepaymentBilan,
          comparison: prepaymentComparison,
          projections: {
            monthlyPaymentSaved,
            freedCashOverHorizon: roundTo(monthlyPaymentSaved * 12 * horizonYears, 2),
          },
        },
        {
          key: "investment",
          label: "Investissement du meme capital",
          bilan: investmentBilan,
          comparison: investmentComparison,
          projections: {
            expectedAnnualReturn,
            projectedFutureValue,
            projectedGain: roundTo(projectedFutureValue - usableCapital, 2),
          },
        },
      ],
    },
  };
}

function runPeaVsLifeInsuranceScenario({ profile, baseBilan, inputs, evaluateProfile }) {
  const initialContribution = ensureNonNegativeNumber(inputs.initialContribution ?? 0, "initialContribution");
  const monthlyContribution = ensureNonNegativeNumber(inputs.monthlyContribution ?? 0, "monthlyContribution");
  const horizonYears = ensurePositiveNumber(inputs.horizonYears ?? 8, "horizonYears");
  const liquidAssets = profile.assets.checkingBuffer + profile.assets.cashSavings;
  const usableInitialContribution = Math.min(initialContribution, liquidAssets);

  if (usableInitialContribution <= 0 && monthlyContribution <= 0) {
    throw new Error("At least one contribution must be positive for pea_vs_life_insurance.");
  }

  const peaProfile = buildInvestmentEnvelopeProfile(profile, usableInitialContribution, monthlyContribution);
  const peaBilan = evaluateProfile(peaProfile);
  const peaComparison = buildBilanComparison(baseBilan, peaBilan);
  const peaAnnualReturn =
    inputs.peaAnnualReturn === undefined
      ? DEFAULT_ENVELOPE_RETURNS.pea[profile.riskProfile.level]
      : ensureNonNegativeNumber(inputs.peaAnnualReturn, "peaAnnualReturn");

  const lifeInsuranceProfile = buildInvestmentEnvelopeProfile(
    profile,
    usableInitialContribution,
    monthlyContribution,
  );
  const lifeInsuranceBilan = evaluateProfile(lifeInsuranceProfile);
  const lifeInsuranceComparison = buildBilanComparison(baseBilan, lifeInsuranceBilan);
  const lifeInsuranceAnnualReturn =
    inputs.lifeInsuranceAnnualReturn === undefined
      ? DEFAULT_ENVELOPE_RETURNS.life_insurance[profile.riskProfile.level]
      : ensureNonNegativeNumber(
          inputs.lifeInsuranceAnnualReturn,
          "lifeInsuranceAnnualReturn",
        );

  const peaFutureValue = projectFutureValue({
    initialContribution: usableInitialContribution,
    monthlyContribution,
    annualReturn: peaAnnualReturn,
    horizonYears,
  });
  const lifeInsuranceFutureValue = projectFutureValue({
    initialContribution: usableInitialContribution,
    monthlyContribution,
    annualReturn: lifeInsuranceAnnualReturn,
    horizonYears,
  });

  return {
    inputs: {
      initialContribution,
      usableInitialContribution,
      monthlyContribution,
      horizonYears,
      peaAnnualReturn,
      lifeInsuranceAnnualReturn,
    },
    assumptions: [
      "Les deux enveloppes ont le meme effort d'investissement initial et mensuel.",
      "L'effort mensuel est traite comme un engagement recurrent qui reduit la marge budgetaire disponible.",
      "Les rendements utilises sont des hypotheses pedagogiques simples, sans fiscalite fine ni frais reels.",
    ],
    summary: {
      headline:
        `Avec ${formatCurrency(usableInitialContribution)} au depart et ${formatCurrency(monthlyContribution)} par mois, ` +
        `le PEA projette ${formatCurrency(peaFutureValue)} contre ${formatCurrency(lifeInsuranceFutureValue)} pour l'assurance-vie.`,
      decisionHint:
        peaFutureValue >= lifeInsuranceFutureValue
          ? "Le PEA projette une valeur future superieure sous les hypotheses retenues."
          : "L'assurance-vie projette une valeur future superieure sous les hypotheses retenues.",
    },
    result: {
      options: [
        {
          key: "pea",
          label: "PEA",
          bilan: peaBilan,
          comparison: peaComparison,
          projections: {
            annualReturn: peaAnnualReturn,
            projectedFutureValue: peaFutureValue,
            projectedGain: roundTo(
              peaFutureValue - usableInitialContribution - monthlyContribution * 12 * horizonYears,
              2,
            ),
          },
        },
        {
          key: "life_insurance",
          label: "Assurance-vie",
          bilan: lifeInsuranceBilan,
          comparison: lifeInsuranceComparison,
          projections: {
            annualReturn: lifeInsuranceAnnualReturn,
            projectedFutureValue: lifeInsuranceFutureValue,
            projectedGain: roundTo(
              lifeInsuranceFutureValue -
                usableInitialContribution -
                monthlyContribution * 12 * horizonYears,
              2,
            ),
          },
        },
      ],
    },
  };
}

function buildInvestmentEnvelopeProfile(profile, initialContribution, monthlyContribution) {
  const simulationProfile = structuredClone(profile);

  consumeLiquidAssets(simulationProfile.assets, initialContribution);
  simulationProfile.assets.financialInvestments = roundTo(
    simulationProfile.assets.financialInvestments + initialContribution,
    2,
  );
  simulationProfile.expenses.otherMonthly = roundTo(
    simulationProfile.expenses.otherMonthly + monthlyContribution,
    2,
  );

  return simulationProfile;
}

function buildBilanComparison(baseBilan, simulatedBilan) {
  const baseMetricMap = indexByKey(baseBilan.metrics);
  const simulatedMetricMap = indexByKey(simulatedBilan.metrics);
  const baseScoreMap = indexByKey(baseBilan.scores);
  const simulatedScoreMap = indexByKey(simulatedBilan.scores);
  const metrics = COMPARISON_METRIC_KEYS.map((metricKey) =>
    buildMetricDelta(baseMetricMap[metricKey], simulatedMetricMap[metricKey]),
  );
  const scores = Object.keys(baseScoreMap).map((scoreKey) =>
    buildScoreDelta(baseScoreMap[scoreKey], simulatedScoreMap[scoreKey]),
  );
  const recommendationImpact = buildRecommendationImpact(
    baseBilan.recommendations,
    simulatedBilan.recommendations,
  );

  return {
    metrics,
    scores,
    recommendationImpact,
    metricMap: indexByKey(metrics),
    scoreMap: indexByKey(scores),
  };
}

function buildMetricDelta(beforeMetric, afterMetric) {
  return {
    key: beforeMetric.key,
    label: beforeMetric.label,
    unit: beforeMetric.unit,
    before: beforeMetric.value,
    after: afterMetric.value,
    delta: roundTo(afterMetric.value - beforeMetric.value, 2),
  };
}

function buildScoreDelta(beforeScore, afterScore) {
  return {
    key: beforeScore.key,
    label: beforeScore.label,
    before: beforeScore.value,
    after: afterScore.value,
    delta: roundTo(afterScore.value - beforeScore.value, 2),
    beforeBand: beforeScore.band,
    afterBand: afterScore.band,
  };
}

function buildRecommendationImpact(baseRecommendations, simulatedRecommendations) {
  const baseMap = indexByKey(baseRecommendations);
  const simulatedMap = indexByKey(simulatedRecommendations);
  const baseKeys = Object.keys(baseMap);
  const simulatedKeys = Object.keys(simulatedMap);

  return {
    added: simulatedKeys.filter((key) => !baseMap[key]).map((key) => simplifyRecommendation(simulatedMap[key])),
    removed: baseKeys.filter((key) => !simulatedMap[key]).map((key) => simplifyRecommendation(baseMap[key])),
    kept: simulatedKeys.filter((key) => baseMap[key]).map((key) => simplifyRecommendation(simulatedMap[key])),
  };
}

function simplifyRecommendation(recommendation) {
  return {
    key: recommendation.key,
    title: recommendation.title,
    priority: recommendation.priority,
  };
}

function resolveTargetDebt(profile, preferredDebtKey) {
  const debtOrder = preferredDebtKey
    ? [preferredDebtKey]
    : ["mortgage", "consumer", "other"];

  for (const key of debtOrder) {
    const balance = getDebtBalance(profile.liabilities, key);
    const payment = getDebtPayment(profile.liabilities, key);

    if (balance > 0 && payment > 0) {
      return { key, balance, payment };
    }
  }

  throw new Error("No eligible debt is available for prepayment.");
}

function getDebtBalance(liabilities, debtKey) {
  switch (debtKey) {
    case "mortgage":
      return liabilities.mortgageBalance;
    case "consumer":
      return liabilities.consumerDebtBalance;
    case "other":
      return liabilities.otherDebtBalance;
    default:
      throw new Error(`Unsupported debt key '${debtKey}'.`);
  }
}

function getDebtPayment(liabilities, debtKey) {
  switch (debtKey) {
    case "mortgage":
      return liabilities.mortgagePaymentMonthly;
    case "consumer":
      return liabilities.consumerDebtPaymentMonthly;
    case "other":
      return liabilities.otherDebtPaymentMonthly;
    default:
      throw new Error(`Unsupported debt key '${debtKey}'.`);
  }
}

function reduceDebt(liabilities, debtKey, prepaymentAmount) {
  const currentBalance = getDebtBalance(liabilities, debtKey);
  const nextBalance = Math.max(currentBalance - prepaymentAmount, 0);
  const ratio = currentBalance > 0 ? nextBalance / currentBalance : 0;
  const nextPayment = roundTo(getDebtPayment(liabilities, debtKey) * ratio, 2);

  switch (debtKey) {
    case "mortgage":
      liabilities.mortgageBalance = roundTo(nextBalance, 2);
      liabilities.mortgagePaymentMonthly = nextPayment;
      break;
    case "consumer":
      liabilities.consumerDebtBalance = roundTo(nextBalance, 2);
      liabilities.consumerDebtPaymentMonthly = nextPayment;
      break;
    case "other":
      liabilities.otherDebtBalance = roundTo(nextBalance, 2);
      liabilities.otherDebtPaymentMonthly = nextPayment;
      break;
    default:
      throw new Error(`Unsupported debt key '${debtKey}'.`);
  }
}

function consumeLiquidAssets(assets, amount) {
  let remaining = roundTo(amount, 2);
  const fromCashSavings = Math.min(assets.cashSavings, remaining);
  assets.cashSavings = roundTo(assets.cashSavings - fromCashSavings, 2);
  remaining = roundTo(remaining - fromCashSavings, 2);

  if (remaining > 0) {
    const fromChecking = Math.min(assets.checkingBuffer, remaining);
    assets.checkingBuffer = roundTo(assets.checkingBuffer - fromChecking, 2);
    remaining = roundTo(remaining - fromChecking, 2);
  }
}

function projectFutureValue({
  initialContribution,
  monthlyContribution,
  annualReturn,
  horizonYears,
}) {
  const yearlyValue = initialContribution * (1 + annualReturn) ** horizonYears;
  const monthlyRate = annualReturn / 12;
  const months = horizonYears * 12;

  if (monthlyContribution === 0) {
    return roundTo(yearlyValue, 2);
  }

  if (monthlyRate === 0) {
    return roundTo(initialContribution + monthlyContribution * months, 2);
  }

  const annuityValue = monthlyContribution * (((1 + monthlyRate) ** months - 1) / monthlyRate);

  return roundTo(yearlyValue + annuityValue, 2);
}

function getScenarioDefinition(scenarioKey) {
  const scenario = simulationCatalog.find((entry) => entry.key === scenarioKey);

  if (!scenario) {
    throw new Error(`Unknown simulation scenario '${scenarioKey}'.`);
  }

  return scenario;
}

function ensurePositiveNumber(value, fieldName) {
  const numericValue = Number(value);

  if (!Number.isFinite(numericValue) || numericValue <= 0) {
    throw new Error(`${fieldName} must be a positive number.`);
  }

  return numericValue;
}

function ensureNonNegativeNumber(value, fieldName) {
  const numericValue = Number(value);

  if (!Number.isFinite(numericValue) || numericValue < 0) {
    throw new Error(`${fieldName} must be a non-negative number.`);
  }

  return numericValue;
}

function indexByKey(items) {
  return Object.fromEntries(items.map((item) => [item.key, item]));
}

function formatCurrency(value) {
  return `${Math.round(value).toLocaleString("fr-FR")} EUR`;
}

function roundTo(value, decimals) {
  const factor = 10 ** decimals;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}
