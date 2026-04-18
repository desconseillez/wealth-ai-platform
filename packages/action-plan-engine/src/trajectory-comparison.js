const PRIORITY_WEIGHT = {
  high: 1,
  medium: 0.7,
  low: 0.4,
};

const HORIZON_WEIGHT = {
  short_term: 1,
  medium_term: 0.8,
  long_term: 0.6,
};

export function buildTrajectoryComparison({ bilan, actions }) {
  const overview = bilan.restitution?.globalOverview ?? null;
  const assumptions = overview?.projection?.assumptions ?? {};
  const horizonYears = overview?.projection?.horizonYears ?? 8;
  const currentScore = Number(overview?.globalScore?.value ?? 50);
  const currentNetWorth = Number(bilan.summary.keyNumbers.netWorth ?? 0);
  const currentPassiveAnnual = Number(overview?.projection?.passiveIncome?.currentAnnual ?? 0);
  const baselineAnnualGrowthRate = Number(assumptions.annualGrowthRate ?? 0.045);
  const baselinePassiveYieldRate = Number(assumptions.passiveYieldRate ?? 0.03);
  const currentGrowthCapital = Number(
    assumptions.currentGrowthCapital ?? Math.max(currentNetWorth * 0.35, 0),
  );
  const currentPassiveCapital = Number(
    assumptions.currentPassiveCapital ?? Math.max(currentNetWorth * 0.2, 0),
  );
  const baselineMonthlyContribution = Number(
    assumptions.monthlyContributionUsed ?? Math.max(bilan.summary.keyNumbers.monthlySavingsCapacity ?? 0, 0),
  );
  const rentalBaseAnnual = Math.max(
    currentPassiveAnnual - currentPassiveCapital * baselinePassiveYieldRate,
    0,
  );
  const actionEffects = aggregateActionEffects(actions);
  const inertiaTrajectory = buildTrajectory({
    key: "inertia",
    label: "Si rien ne change",
    captureRate: 0.65,
    monthlyContributionBase: baselineMonthlyContribution,
    monthlyContributionBoost: 0,
    annualGrowthRate: baselineAnnualGrowthRate,
    passiveYieldRate: baselinePassiveYieldRate,
    currentGrowthCapital,
    currentPassiveCapital,
    currentNetWorth,
    currentScore,
    scoreGain: 0,
    rentalBaseAnnual,
    horizonYears,
  });
  const actionTrajectory = buildTrajectory({
    key: "action",
    label: "Si le plan est applique",
    captureRate: 0.9,
    monthlyContributionBase: baselineMonthlyContribution,
    monthlyContributionBoost: actionEffects.monthlyContributionDelta,
    annualGrowthRate: baselineAnnualGrowthRate + actionEffects.annualGrowthRateDelta,
    passiveYieldRate: baselinePassiveYieldRate + actionEffects.passiveYieldRateDelta,
    currentGrowthCapital: currentGrowthCapital + actionEffects.upfrontProductiveCapitalShift,
    currentPassiveCapital: currentPassiveCapital + actionEffects.upfrontProductiveCapitalShift,
    currentNetWorth,
    currentScore,
    scoreGain: actionEffects.scoreDelta,
    rentalBaseAnnual,
    horizonYears,
  });
  const deltas = buildTrajectoryDeltas(inertiaTrajectory, actionTrajectory);

  return {
    version: "trajectory-comparison-v1",
    horizonYears,
    assumptions: {
      inertia: [
        "Le contexte budgetaire et patrimonial reste globalement identique.",
        "La marge mensuelle actuelle est convertie de facon partielle en progression patrimoniale, sans optimisation structurelle.",
        "Aucune amelioration de dette, d'allocation ou d'organisation de l'epargne n'est supposee.",
      ],
      action: [
        "Les actions prioritaires du plan sont appliquees progressivement et produisent leurs effets attendus de facon prudente.",
        "Une part plus importante de la marge mensuelle est structuree et redirigee vers les objectifs utiles.",
        "Les actions d'investissement ou d'allocation apportent un gain modere d'efficacite sur la croissance et les revenus passifs.",
      ],
    },
    trajectories: [inertiaTrajectory, actionTrajectory],
    deltas,
    summary: buildTrajectorySummary({ deltas, horizonYears, actionEffects }),
  };
}

function aggregateActionEffects(actions) {
  const prioritizedActions = actions.slice(0, 6);
  const aggregated = {
    monthlyContributionDelta: 0,
    annualGrowthRateDelta: 0,
    passiveYieldRateDelta: 0,
    scoreDelta: 0,
    upfrontProductiveCapitalShift: 0,
  };

  for (const action of prioritizedActions) {
    const effect = action.effectEstimate ?? {};
    const weight =
      (PRIORITY_WEIGHT[action.priority] ?? PRIORITY_WEIGHT.low) *
      (HORIZON_WEIGHT[action.horizon] ?? HORIZON_WEIGHT.medium_term);

    aggregated.monthlyContributionDelta += Number(effect.monthlyContributionDelta ?? 0) * weight;
    aggregated.annualGrowthRateDelta += Number(effect.annualGrowthRateDelta ?? 0) * weight;
    aggregated.passiveYieldRateDelta += Number(effect.passiveYieldRateDelta ?? 0) * weight;
    aggregated.scoreDelta += Number(effect.scoreDelta ?? 0) * weight;
    aggregated.upfrontProductiveCapitalShift += Number(effect.upfrontProductiveCapitalShift ?? 0) * weight;
  }

  return {
    monthlyContributionDelta: roundTo(Math.min(aggregated.monthlyContributionDelta, 500), 0),
    annualGrowthRateDelta: roundTo(Math.min(aggregated.annualGrowthRateDelta, 0.015), 4),
    passiveYieldRateDelta: roundTo(Math.min(aggregated.passiveYieldRateDelta, 0.01), 4),
    scoreDelta: roundTo(Math.min(aggregated.scoreDelta, 18), 1),
    upfrontProductiveCapitalShift: roundTo(Math.min(aggregated.upfrontProductiveCapitalShift, 25000), 0),
  };
}

function buildTrajectory({
  key,
  label,
  captureRate,
  monthlyContributionBase,
  monthlyContributionBoost,
  annualGrowthRate,
  passiveYieldRate,
  currentGrowthCapital,
  currentPassiveCapital,
  currentNetWorth,
  currentScore,
  scoreGain,
  rentalBaseAnnual,
  horizonYears,
}) {
  const effectiveMonthlyContribution = Math.max(
    monthlyContributionBase * captureRate + monthlyContributionBoost,
    0,
  );
  const projectedGrowthCapital = projectFutureValue({
    initialContribution: currentGrowthCapital,
    monthlyContribution: effectiveMonthlyContribution,
    annualReturn: annualGrowthRate,
    horizonYears,
  });
  const projectedPassiveCapital = projectFutureValue({
    initialContribution: currentPassiveCapital,
    monthlyContribution: effectiveMonthlyContribution,
    annualReturn: annualGrowthRate,
    horizonYears,
  });
  const projectedNetWorth = roundTo(
    currentNetWorth + (projectedGrowthCapital - currentGrowthCapital),
    0,
  );
  const projectedPassiveAnnual = roundTo(
    rentalBaseAnnual + projectedPassiveCapital * passiveYieldRate,
    0,
  );

  return {
    key,
    label,
    assumptionsLabel:
      key === "inertia"
        ? "Trajectoire sans correction structurelle"
        : "Trajectoire avec mise en oeuvre progressive du plan",
    monthlyContributionUsed: roundTo(effectiveMonthlyContribution, 0),
    annualGrowthRate: roundTo(annualGrowthRate, 4),
    passiveYieldRate: roundTo(passiveYieldRate, 4),
    projectedScore: roundTo(Math.min(currentScore + scoreGain, 100), 1),
    wealth: {
      projectedNetWorth,
      delta: roundTo(projectedNetWorth - currentNetWorth, 0),
    },
    passiveIncome: {
      projectedAnnual: projectedPassiveAnnual,
      deltaAnnual: roundTo(projectedPassiveAnnual - rentalBaseAnnual, 0),
      projectedMonthly: roundTo(projectedPassiveAnnual / 12, 0),
    },
  };
}

function buildTrajectoryDeltas(inertiaTrajectory, actionTrajectory) {
  return {
    projectedScore: roundTo(actionTrajectory.projectedScore - inertiaTrajectory.projectedScore, 1),
    projectedNetWorth: roundTo(
      actionTrajectory.wealth.projectedNetWorth - inertiaTrajectory.wealth.projectedNetWorth,
      0,
    ),
    projectedPassiveAnnual: roundTo(
      actionTrajectory.passiveIncome.projectedAnnual - inertiaTrajectory.passiveIncome.projectedAnnual,
      0,
    ),
    projectedPassiveMonthly: roundTo(
      actionTrajectory.passiveIncome.projectedMonthly - inertiaTrajectory.passiveIncome.projectedMonthly,
      0,
    ),
    monthlyContributionUsed: roundTo(
      actionTrajectory.monthlyContributionUsed - inertiaTrajectory.monthlyContributionUsed,
      0,
    ),
  };
}

function buildTrajectorySummary({ deltas, horizonYears, actionEffects }) {
  const sentences = [];

  if (deltas.projectedNetWorth > 0) {
    sentences.push(
      `A horizon ${horizonYears} ans, appliquer le plan pourrait representer environ ${formatCurrency(deltas.projectedNetWorth)} de patrimoine net supplementaire.`,
    );
  }

  if (deltas.projectedPassiveMonthly > 0) {
    sentences.push(
      `Le plan pourrait aussi ajouter environ ${formatCurrency(deltas.projectedPassiveMonthly)} de revenus passifs mensuels supplementaires.`,
    );
  }

  if (deltas.projectedScore > 0) {
    sentences.push(
      `La trajectoire action ameliore egalement le score global projete d'environ ${deltas.projectedScore} point(s).`,
    );
  }

  if (actionEffects.monthlyContributionDelta > 0) {
    sentences.push(
      `Le principal levier vient d'une meilleure transformation de la marge mensuelle, avec environ ${formatCurrency(actionEffects.monthlyContributionDelta)} supplementaires structures chaque mois.`,
    );
  }

  if (sentences.length === 0) {
    return `A horizon ${horizonYears} ans, le plan conserve surtout un effet de discipline et de pilotage. Les gains projetes restent limites tant que les leviers budgetaires, d'investissement ou de dette ne changent pas davantage.`;
  }

  return sentences.join(" ");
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

function roundTo(value, decimals) {
  const factor = 10 ** decimals;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

function formatCurrency(value) {
  return `${Math.round(Number(value) || 0).toLocaleString("fr-FR")} EUR`;
}
