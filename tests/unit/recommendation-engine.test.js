import assert from "node:assert/strict";
import test from "node:test";

import { calculateBaseBilan } from "#calc/index.js";
import { createEmptyProfile } from "#domain/index.js";
import { evaluateRecommendations } from "#rules/index.js";
import { calculateScores } from "#scores/index.js";

test("evaluateRecommendations returns deterministic recommendations with evidence", () => {
  const profile = createEmptyProfile();
  profile.incomes.salaryNetMonthly = 3200;
  profile.expenses.housingMonthly = 1200;
  profile.expenses.livingMonthly = 900;
  profile.expenses.insuranceMonthly = 140;
  profile.expenses.transportMonthly = 180;
  profile.expenses.taxesMonthly = 220;
  profile.liabilities.consumerDebtPaymentMonthly = 420;
  profile.assets.checkingBuffer = 300;
  profile.assets.cashSavings = 800;
  profile.assets.realEstate = 150000;
  profile.objectives.emergencyFundTargetMonths = 6;
  profile.objectives.targetMonthlySavings = 400;
  profile.objectives.investmentHorizonYears = 7;

  const bilan = calculateBaseBilan(profile);
  const scores = calculateScores({
    profile,
    metrics: bilan.metrics,
  });
  const recommendations = evaluateRecommendations({
    profile,
    metrics: bilan.metrics,
    scores,
  });
  const recommendationKeys = recommendations.map((recommendation) => recommendation.key);

  assert.ok(recommendationKeys.includes("build_emergency_fund"));
  assert.ok(recommendationKeys.includes("stabilize_budget"));
  assert.ok(recommendationKeys.includes("rebalance_concentration"));
  assert.ok(
    recommendations.every((recommendation) => recommendation.evidence.length > 0),
  );
  assert.ok(
    recommendations.every((recommendation) => recommendation.triggeredBy.length > 0),
  );
});
