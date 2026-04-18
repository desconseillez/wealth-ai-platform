import assert from "node:assert/strict";
import test from "node:test";

import {
  formatMetricDelta,
  formatMetricValue,
  getProjectionEntries,
  scenarioFormCatalog,
} from "../../apps/web/presenters.js";

test("formatMetricValue formats ratio and monthly currency metrics for the UI", () => {
  assert.equal(formatMetricValue({ value: 0.1561, unit: "ratio" }), "15,6 %");
  assert.equal(
    formatMetricValue({ value: 1465, unit: "currency_month" }),
    "1 465,00 € / mois",
  );
});

test("formatMetricDelta produces readable deltas for the comparison tables", () => {
  assert.equal(
    formatMetricDelta({ delta: 80, unit: "currency_month" }),
    "+80,00 € / mois",
  );
  assert.equal(formatMetricDelta({ delta: -0.021, unit: "ratio" }), "-2,1 pts");
});

test("getProjectionEntries labels and formats projection values for option cards", () => {
  const entries = getProjectionEntries({
    monthlyPaymentSaved: 120,
    expectedAnnualReturn: 0.05,
  });

  assert.equal(entries[0].label, "Mensualite liberee");
  assert.equal(entries[0].value, "120,00 €");
  assert.equal(entries[1].value, "5,0 %");
});

test("scenarioFormCatalog keeps the three MVP simulation scenarios available in the UI", () => {
  assert.deepEqual(Object.keys(scenarioFormCatalog).sort(), [
    "expense_reduction",
    "pea_vs_life_insurance",
    "prepayment_vs_investment",
  ]);
});
