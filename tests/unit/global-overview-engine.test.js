import assert from "node:assert/strict";
import test from "node:test";

import { buildBilanEvaluation } from "#api/application/bilan-runtime.js";
import { createEmptyProfile } from "#domain/index.js";

test("buildBilanEvaluation exposes a readable global overview", () => {
  const profile = createEmptyProfile();
  profile.household.adultsCount = 2;
  profile.household.dependentsCount = 1;
  profile.employment.primaryStatus = "employee";
  profile.employment.incomeStability = "stable";
  profile.incomes.salaryNetMonthly = 5200;
  profile.incomes.rentalNetMonthly = 350;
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
  profile.assets.cashSavings = 14000;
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
  profile.riskProfile.level = "balanced";

  const bilan = buildBilanEvaluation(profile);
  const overview = bilan.restitution.globalOverview;

  assert.ok(overview);
  assert.equal(overview.version, "global-overview-v1");
  assert.ok(overview.globalScore.value > 0);
  assert.ok(overview.globalScore.value <= 100);
  assert.ok(overview.globalScore.components.length >= 4);
  assert.ok(["a_stabiliser", "en_consolidation", "equilibre", "optimise"].includes(overview.positioning.key));
  assert.ok(overview.projection.horizonYears >= 3);
  assert.ok(overview.projection.wealth.projectedNetWorth >= bilan.summary.keyNumbers.netWorth);
  assert.ok(overview.projection.passiveIncome.projectedAnnual >= overview.projection.passiveIncome.currentAnnual);
  assert.ok(overview.opportunities.length >= 1);
});
