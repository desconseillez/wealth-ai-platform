import assert from "node:assert/strict";
import test from "node:test";

import { calculateBaseBilan } from "#calc/index.js";
import { createEmptyProfile } from "#domain/index.js";
import { calculateScores } from "#scores/index.js";

test("calculateScores returns transparent score decompositions", () => {
  const profile = createEmptyProfile();
  profile.incomes.salaryNetMonthly = 5000;
  profile.expenses.housingMonthly = 1100;
  profile.expenses.livingMonthly = 900;
  profile.expenses.insuranceMonthly = 120;
  profile.expenses.transportMonthly = 180;
  profile.expenses.taxesMonthly = 300;
  profile.assets.checkingBuffer = 2000;
  profile.assets.cashSavings = 12000;
  profile.assets.financialInvestments = 22000;
  profile.liabilities.mortgagePaymentMonthly = 850;
  profile.objectives.investmentHorizonYears = 10;
  profile.objectives.targetMonthlySavings = 800;
  profile.objectives.priorities = ["long_term_investing"];
  profile.riskProfile.level = "balanced";

  const bilan = calculateBaseBilan(profile);
  const scores = calculateScores({
    profile,
    metrics: bilan.metrics,
  });
  const scoreMap = Object.fromEntries(scores.map((score) => [score.key, score]));

  assert.equal(scores.length, 2);
  assert.ok(scoreMap.borrowing_capacity_score.value > 60);
  assert.equal(scoreMap.borrowing_capacity_score.factors.length, 4);
  assert.equal(scoreMap.investment_readiness_score.factors.length, 4);
  assert.equal(scoreMap.borrowing_capacity_score.factors[0].input.key, "debt_ratio");
  assert.match(scoreMap.investment_readiness_score.summary, /Preparation a l'investissement/);
});
