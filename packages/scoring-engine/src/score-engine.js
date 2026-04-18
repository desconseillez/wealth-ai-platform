import { scoreModels } from "#config/scoring/score-models.js";

export function calculateScores({ profile, metrics }) {
  const metricMap = indexByKey(metrics);
  const derivedInputs = buildDerivedInputs({ profile, metricMap });

  return scoreModels.map((model) => calculateScoreModel(model, { metricMap, derivedInputs }));
}

function calculateScoreModel(model, context) {
  const factors = model.factors.map((factor) => calculateFactor(factor, context));
  const value = roundTo(
    factors.reduce((sum, factor) => sum + factor.weightedContribution, 0),
    2,
  );
  const band = resolveBand(model.outputScale.bands, value);

  return {
    key: model.key,
    version: model.version,
    label: model.label,
    description: model.description,
    scale: model.outputScale,
    value,
    band,
    summary: buildScoreSummary(model.label, band, factors),
    factors,
  };
}

function calculateFactor(factor, context) {
  const input = resolveInput(factor.input, context);
  const normalizedScore = roundTo(normalizeScore(factor, input.value), 2);
  const weightedContribution = roundTo(normalizedScore * factor.weight, 2);

  return {
    key: factor.key,
    label: factor.label,
    weight: factor.weight,
    input: {
      type: factor.input.type,
      key: factor.input.key,
      label: input.label,
      unit: input.unit,
      value: input.value,
      details: input.details ?? null,
    },
    preferredDirection: factor.preferredDirection,
    normalization: factor.normalization,
    normalizedScore,
    weightedContribution,
    explanation: factor.explanation,
  };
}

function resolveInput(input, context) {
  if (input.type === "metric") {
    const metric = context.metricMap[input.key];

    if (!metric) {
      throw new Error(`Unknown metric '${input.key}' required by the scoring engine.`);
    }

    if (typeof metric.value !== "number") {
      throw new Error(`Metric '${input.key}' must resolve to a numeric value for scoring.`);
    }

    return {
      label: metric.label,
      unit: metric.unit,
      value: metric.value,
      details: null,
    };
  }

  if (input.type === "derived") {
    const derivedInput = context.derivedInputs[input.key];

    if (!derivedInput) {
      throw new Error(`Unknown derived input '${input.key}' required by the scoring engine.`);
    }

    return derivedInput;
  }

  throw new Error(`Unsupported score input type '${input.type}'.`);
}

function buildDerivedInputs({ profile, metricMap }) {
  return {
    income_stability_index: buildIncomeStabilityInput(profile),
    objective_clarity_score: buildObjectiveClarityInput(profile),
    risk_alignment_score: buildRiskAlignmentInput({ profile, metricMap }),
  };
}

function buildIncomeStabilityInput(profile) {
  const baseByStatus = {
    employee: 75,
    self_employed: 60,
    retired: 85,
    mixed: 65,
    other: 50,
  };
  const adjustmentByStability = {
    stable: 15,
    variable: -10,
    transitional: -20,
  };

  const value = clamp(
    (baseByStatus[profile.employment.primaryStatus] ?? 50) +
      (adjustmentByStability[profile.employment.incomeStability] ?? 0),
    0,
    100,
  );

  return {
    label: "Indice de stabilite des revenus",
    unit: "score",
    value,
    details: {
      primaryStatus: profile.employment.primaryStatus,
      incomeStability: profile.employment.incomeStability,
    },
  };
}

function buildObjectiveClarityInput(profile) {
  let value = 0;

  if (profile.objectives.investmentHorizonYears >= 5) {
    value += 35;
  } else if (profile.objectives.investmentHorizonYears > 0) {
    value += 20;
  }

  if (profile.objectives.targetMonthlySavings > 0) {
    value += 30;
  }

  if (profile.objectives.priorities.length > 0) {
    value += 35;
  }

  return {
    label: "Indice de clarte des objectifs",
    unit: "score",
    value: clamp(value, 0, 100),
    details: {
      investmentHorizonYears: profile.objectives.investmentHorizonYears,
      targetMonthlySavings: profile.objectives.targetMonthlySavings,
      prioritiesCount: profile.objectives.priorities.length,
    },
  };
}

function buildRiskAlignmentInput({ profile, metricMap }) {
  const baseByRiskProfile = {
    prudent: 70,
    balanced: 80,
    dynamic: 90,
  };
  const realEstateShare = metricMap.allocation_real_estate_share?.value ?? 0;
  const cryptoShare = metricMap.allocation_crypto_share?.value ?? 0;

  let value = baseByRiskProfile[profile.riskProfile.level] ?? 70;

  if (realEstateShare >= 0.8) {
    value -= 10;
  }

  if (profile.riskProfile.level === "prudent" && cryptoShare > 0.05) {
    value -= 25;
  } else if (profile.riskProfile.level === "balanced" && cryptoShare > 0.1) {
    value -= 15;
  } else if (profile.riskProfile.level === "dynamic" && cryptoShare > 0.2) {
    value -= 10;
  }

  if (profile.objectives.investmentHorizonYears < 5 && profile.riskProfile.level === "dynamic") {
    value -= 10;
  }

  return {
    label: "Indice de coherence profil-risque",
    unit: "score",
    value: clamp(value, 0, 100),
    details: {
      riskProfile: profile.riskProfile.level,
      investmentHorizonYears: profile.objectives.investmentHorizonYears,
      allocationRealEstateShare: realEstateShare,
      allocationCryptoShare: cryptoShare,
    },
  };
}

function normalizeScore(factor, rawValue) {
  if (!Number.isFinite(rawValue)) {
    return 0;
  }

  if (factor.preferredDirection === "higher_is_better") {
    return normalizeHigherIsBetter(rawValue, factor.normalization);
  }

  if (factor.preferredDirection === "lower_is_better") {
    return normalizeLowerIsBetter(rawValue, factor.normalization);
  }

  throw new Error(`Unsupported preferredDirection '${factor.preferredDirection}'.`);
}

function normalizeHigherIsBetter(rawValue, normalization) {
  const bad = normalization.badAtOrBelow;
  const good = normalization.goodAtOrAbove;

  if (rawValue <= bad) {
    return 0;
  }

  if (rawValue >= good) {
    return 100;
  }

  return ((rawValue - bad) / (good - bad)) * 100;
}

function normalizeLowerIsBetter(rawValue, normalization) {
  const good = normalization.goodAtOrBelow;
  const bad = normalization.badAtOrAbove;

  if (rawValue <= good) {
    return 100;
  }

  if (rawValue >= bad) {
    return 0;
  }

  return ((bad - rawValue) / (bad - good)) * 100;
}

function buildScoreSummary(label, band, factors) {
  const strongestFactor = factors.reduce((best, current) =>
    current.normalizedScore > best.normalizedScore ? current : best,
  );
  const weakestFactor = factors.reduce((worst, current) =>
    current.normalizedScore < worst.normalizedScore ? current : worst,
  );

  if (weakestFactor.normalizedScore <= 45) {
    return `${label} en zone '${band}' surtout freine par '${weakestFactor.label}'.`;
  }

  if (strongestFactor.normalizedScore >= 75) {
    return `${label} en zone '${band}' soutenu par '${strongestFactor.label}'.`;
  }

  return `${label} en zone '${band}' avec un profil intermediaire a consolider.`;
}

function resolveBand(bands, value) {
  const matchedBand = bands.find((band) => value <= band.max);
  return matchedBand?.label ?? bands.at(-1)?.label ?? "indetermine";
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
