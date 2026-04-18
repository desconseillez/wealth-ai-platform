import assert from "node:assert/strict";
import test from "node:test";

import { buildBilanEvaluation } from "#api/application/bilan-runtime.js";
import { buildActionPlan } from "#plan/index.js";
import { createEmptyProfile } from "#domain/index.js";
import { runSimulation } from "#sim/index.js";

test("buildActionPlan turns a bilan and simulations into a prioritized execution plan", () => {
  const profile = createEmptyProfile();
  profile.household.adultsCount = 2;
  profile.household.dependentsCount = 1;
  profile.employment.primaryStatus = "employee";
  profile.employment.incomeStability = "stable";
  profile.incomes.salaryNetMonthly = 5200;
  profile.incomes.rentalNetMonthly = 300;
  profile.expenses.housingMonthly = 1250;
  profile.expenses.livingMonthly = 980;
  profile.expenses.insuranceMonthly = 140;
  profile.expenses.transportMonthly = 220;
  profile.expenses.educationMonthly = 120;
  profile.expenses.taxesMonthly = 280;
  profile.expenses.leisureMonthly = 200;
  profile.expenses.subscriptionsMonthly = 45;
  profile.expenses.otherMonthly = 110;
  profile.assets.checkingBuffer = 2500;
  profile.assets.cashSavings = 16000;
  profile.assets.financialInvestments = 21000;
  profile.assets.retirement = 12000;
  profile.assets.realEstate = 180000;
  profile.assets.crypto = 1500;
  profile.liabilities.mortgageBalance = 128000;
  profile.liabilities.mortgagePaymentMonthly = 890;
  profile.objectives.emergencyFundTargetMonths = 6;
  profile.objectives.investmentHorizonYears = 10;
  profile.objectives.targetMonthlySavings = 1000;
  profile.objectives.priorities = ["emergency_fund", "long_term_investing"];

  const bilan = buildBilanEvaluation(profile);
  const expenseSimulation = runSimulation({
    scenarioKey: "expense_reduction",
    profile,
    baseBilan: bilan,
    inputs: {
      expenseField: "leisureMonthly",
      monthlyReduction: 80,
    },
    evaluateProfile: (profileData) => buildBilanEvaluation(profileData),
  });
  const debtSimulation = runSimulation({
    scenarioKey: "prepayment_vs_investment",
    profile,
    baseBilan: bilan,
    inputs: {
      availableCapital: 10000,
      horizonYears: 8,
      expectedAnnualReturn: 0.05,
    },
    evaluateProfile: (profileData) => buildBilanEvaluation(profileData),
  });

  const plan = buildActionPlan({
    householdId: "household-test",
    generatedAt: "2026-04-18T10:00:00.000Z",
    bilan: {
      id: "bilan-test",
      profileVersionId: "profile-v1",
      ...bilan,
    },
    simulations: [
      {
        id: "sim-debt",
        scenarioKey: debtSimulation.scenarioKey,
        label: debtSimulation.label,
        summary: debtSimulation.summary,
        result: debtSimulation.result,
        createdAt: "2026-04-18T09:00:00.000Z",
      },
      {
        id: "sim-budget",
        scenarioKey: expenseSimulation.scenarioKey,
        label: expenseSimulation.label,
        summary: expenseSimulation.summary,
        result: expenseSimulation.result,
        createdAt: "2026-04-18T08:00:00.000Z",
      },
    ],
  });

  assert.equal(plan.version, "action-plan-v1");
  assert.equal(plan.sections.length, 3);
  assert.ok(plan.topActions.length >= 1);
  assert.ok(plan.actions.some((action) => action.sourceType === "simulation_recommendation"));
  assert.ok(plan.actions.some((action) => action.sourceType === "bilan_recommendation"));
  assert.ok(plan.sections.some((section) => section.actions.length > 0));
  assert.match(plan.summary.headline, /Plan d'action/);
  assert.ok(plan.pedagogy.prioritizationRules.length >= 3);
  assert.equal(plan.trajectoryComparison.version, "trajectory-comparison-v1");
  assert.equal(plan.trajectoryComparison.trajectories.length, 2);
  assert.equal(plan.trajectoryComparison.trajectories[0].key, "inertia");
  assert.equal(plan.trajectoryComparison.trajectories[1].key, "action");
  assert.ok(plan.trajectoryComparison.deltas.projectedNetWorth >= 0);
  assert.ok(plan.trajectoryComparison.summary.length > 0);
});
