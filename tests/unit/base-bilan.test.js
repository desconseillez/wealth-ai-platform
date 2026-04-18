import assert from "node:assert/strict";
import test from "node:test";

import { calculateBaseBilan } from "#calc/index.js";
import { createEmptyProfile } from "#domain/index.js";

test("calculateBaseBilan computes budget, debt and wealth indicators", () => {
  const profile = createEmptyProfile();
  profile.household.adultsCount = 2;
  profile.incomes.salaryNetMonthly = 5000;
  profile.incomes.rentalNetMonthly = 500;
  profile.expenses.housingMonthly = 1200;
  profile.expenses.livingMonthly = 950;
  profile.expenses.insuranceMonthly = 120;
  profile.expenses.transportMonthly = 180;
  profile.expenses.taxesMonthly = 300;
  profile.expenses.leisureMonthly = 200;
  profile.expenses.subscriptionsMonthly = 50;
  profile.assets.checkingBuffer = 2500;
  profile.assets.cashSavings = 9000;
  profile.assets.financialInvestments = 15000;
  profile.assets.crypto = 1200;
  profile.liabilities.mortgageBalance = 120000;
  profile.liabilities.mortgagePaymentMonthly = 850;
  profile.objectives.emergencyFundTargetMonths = 6;

  const bilan = calculateBaseBilan(profile);
  const metricMap = Object.fromEntries(bilan.metrics.map((metric) => [metric.key, metric]));

  assert.equal(metricMap.total_monthly_income.value, 5500);
  assert.equal(metricMap.total_monthly_expenses_excluding_debt.value, 3000);
  assert.equal(metricMap.total_monthly_debt_payments.value, 850);
  assert.equal(metricMap.monthly_savings_capacity.value, 1650);
  assert.equal(metricMap.target_monthly_savings_gap.value, 1650);
  assert.equal(metricMap.debt_ratio.value, 0.1545);
  assert.equal(metricMap.living_remainder.value, 1900);
  assert.equal(metricMap.net_worth.value, -92300);
  assert.equal(metricMap.emergency_fund_months.value, 2.99);
  assert.equal(metricMap.allocation_real_estate_share.value, 0);
  assert.equal(metricMap.allocation_crypto_share.value, 0.0433);
  assert.equal(bilan.summary.keyNumbers.monthlySavingsCapacity, 1650);
  assert.equal(bilan.restitution.cards.length, 4);
});

test("calculateBaseBilan produces a fragile analysis when budget is negative", () => {
  const profile = createEmptyProfile();
  profile.incomes.salaryNetMonthly = 2200;
  profile.expenses.housingMonthly = 950;
  profile.expenses.livingMonthly = 700;
  profile.expenses.transportMonthly = 140;
  profile.expenses.taxesMonthly = 120;
  profile.liabilities.consumerDebtPaymentMonthly = 450;
  profile.assets.checkingBuffer = 300;
  profile.assets.cashSavings = 200;

  const bilan = calculateBaseBilan(profile);

  assert.equal(bilan.analysis.globalStatus, "fragile");
  assert.match(bilan.analysis.headline, /stabilisee/);
  assert.ok(bilan.analysis.watchpoints.some((item) => item.key === "budget_deficit"));
  assert.ok(bilan.analysis.watchpoints.some((item) => item.key === "critical_emergency_fund"));
});
