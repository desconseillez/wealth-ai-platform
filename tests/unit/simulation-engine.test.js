import assert from "node:assert/strict";
import test from "node:test";

import { buildBilanEvaluation } from "#api/application/bilan-runtime.js";
import { createEmptyProfile } from "#domain/index.js";
import { runSimulation } from "#sim/index.js";

test("runSimulation improves the budget comparison for an expense reduction scenario", () => {
  const profile = createEmptyProfile();
  profile.incomes.salaryNetMonthly = 3800;
  profile.expenses.housingMonthly = 1100;
  profile.expenses.livingMonthly = 900;
  profile.expenses.transportMonthly = 220;
  profile.expenses.leisureMonthly = 180;
  profile.expenses.otherMonthly = 160;
  profile.assets.checkingBuffer = 1200;
  profile.assets.cashSavings = 3500;

  const baseBilan = buildBilanEvaluation(profile);
  const simulation = runSimulation({
    scenarioKey: "expense_reduction",
    profile,
    baseBilan,
    inputs: {
      expenseField: "leisureMonthly",
      monthlyReduction: 80,
    },
    evaluateProfile: (profileData) => buildBilanEvaluation(profileData),
  });

  assert.equal(simulation.scenarioKey, "expense_reduction");
  assert.equal(simulation.result.options.length, 1);
  assert.equal(simulation.summary.recommendedOptionKey, "reduced_expense");
  assert.ok(simulation.result.decisionGuide.recommendedOption.why.length > 0);
  assert.ok(simulation.result.options[0].interpretation.advantages.length > 0);
  assert.equal(
    simulation.result.options[0].comparison.metricMap.monthly_savings_capacity.delta,
    80,
  );
});

test("runSimulation returns two options for prepayment versus investment", () => {
  const profile = createEmptyProfile();
  profile.incomes.salaryNetMonthly = 5400;
  profile.expenses.housingMonthly = 1300;
  profile.expenses.livingMonthly = 1000;
  profile.expenses.transportMonthly = 200;
  profile.expenses.taxesMonthly = 300;
  profile.assets.checkingBuffer = 2000;
  profile.assets.cashSavings = 18000;
  profile.assets.financialInvestments = 12000;
  profile.liabilities.mortgageBalance = 150000;
  profile.liabilities.mortgagePaymentMonthly = 980;

  const baseBilan = buildBilanEvaluation(profile);
  const simulation = runSimulation({
    scenarioKey: "prepayment_vs_investment",
    profile,
    baseBilan,
    inputs: {
      availableCapital: 10000,
      horizonYears: 8,
      expectedAnnualReturn: 0.05,
    },
    evaluateProfile: (profileData) => buildBilanEvaluation(profileData),
  });

  assert.equal(simulation.result.options.length, 2);
  assert.ok(["prepayment", "investment"].includes(simulation.summary.recommendedOptionKey));
  assert.ok(simulation.result.decisionGuide.recommendedOption.bestFor.length > 0);
  assert.ok(
    simulation.result.options[0].projections.monthlyPaymentSaved > 0,
  );
  assert.ok(
    simulation.result.options[1].projections.projectedFutureValue > 10000,
  );
  assert.ok(simulation.result.options[0].interpretation.risks.length > 0);
  assert.ok(simulation.result.options[1].interpretation.preferableWhen.length > 0);
});
