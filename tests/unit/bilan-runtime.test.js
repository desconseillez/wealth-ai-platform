import assert from "node:assert/strict";
import test from "node:test";

import { buildBilanEvaluation } from "#api/application/bilan-runtime.js";
import { createEmptyProfile } from "#domain/index.js";

test("buildBilanEvaluation enriches the bilan with a decision guide", () => {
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

  const bilan = buildBilanEvaluation(profile);
  const guide = bilan.restitution.decisionGuide;

  assert.ok(guide);
  assert.equal(guide.version, "bilan-decision-v1");
  assert.match(guide.situationReading, /reserve|situation/i);
  assert.match(guide.globalSynthesis.headline, /Lecture globale/);
  assert.ok(guide.strengths.length >= 1);
  assert.ok(guide.weaknesses.length >= 1);
  assert.ok(guide.recommendedActions.length >= 1);
  assert.ok(guide.watchpoints.length >= 1);
  assert.ok(guide.nextSteps.length >= 1);
  assert.ok(guide.pedagogy.assumptionsExplained.length >= 2);
  assert.ok(guide.pedagogy.calculationLimits.length >= 3);
});
