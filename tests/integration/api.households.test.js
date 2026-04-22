import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

import { createApp } from "#api/app.js";

test("health endpoint reports a ready database", async (context) => {
  const harness = await startHarness();
  context.after(async () => harness.cleanup());

  const response = await fetch(`${harness.baseUrl}/health`);
  const payload = await response.json();

  assert.equal(response.status, 200);
  assert.equal(payload.data.status, "ok");
  assert.equal(payload.data.database.status, "up");
  assert.equal(payload.data.database.driver, "sqlite");
  assert.equal(payload.data.database.appliedMigrations, 4);
  assert.equal(response.headers.get("x-frame-options"), "DENY");
  assert.match(response.headers.get("content-security-policy"), /default-src 'self'/);
});

test("public demo endpoint exposes a ready-to-open household when enabled", async (context) => {
  const harness = await startHarness({
    bootstrapDemo: true,
  });
  context.after(async () => harness.cleanup());

  const response = await fetch(`${harness.baseUrl}/api/v1/demo-household`);
  const payload = await response.json();

  assert.equal(response.status, 200);
  assert.equal(payload.data.available, true);
  assert.equal(payload.data.household.reference, "DEMO-FR-001");
  assert.equal(payload.data.action.title, "Ouvrir la demo");
});

test("admin bootstrap endpoints are blocked when public protection is enabled", async (context) => {
  const harness = await startHarness({
    protectAdminEndpoints: true,
    bootstrapDemo: false,
  });
  context.after(async () => harness.cleanup());

  const createHouseholdResponse = await fetch(`${harness.baseUrl}/api/v1/households`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
    },
    body: JSON.stringify({
      label: "Foyer public",
      ownerEmail: "public@example.com",
    }),
  });
  const payload = await createHouseholdResponse.json();

  assert.equal(createHouseholdResponse.status, 403);
  assert.equal(payload.error.code, "admin_access_required");
});

test("guided onboarding creates a household, profile and first bilan in one call", async (context) => {
  const harness = await startHarness();
  context.after(async () => harness.cleanup());

  const response = await fetch(`${harness.baseUrl}/api/v1/onboarding/intake`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
    },
    body: JSON.stringify({
      ownerEmail: "wizard@example.com",
      label: "Foyer Wizard",
      patch: {
        household: {
          maritalStatus: "married",
          taxResidency: "FR",
          adultsCount: 2,
          dependentsCount: 1,
          housingStatus: "owner",
        },
        employment: {
          primaryStatus: "employee",
          incomeStability: "stable",
        },
        incomes: {
          salaryNetMonthly: 4800,
          selfEmployedNetMonthly: 0,
          rentalNetMonthly: 250,
          pensionNetMonthly: 0,
          benefitsNetMonthly: 0,
          otherNetMonthly: 100,
        },
        expenses: {
          housingMonthly: 1250,
          livingMonthly: 900,
          insuranceMonthly: 130,
          transportMonthly: 180,
          educationMonthly: 100,
          taxesMonthly: 250,
          leisureMonthly: 180,
          subscriptionsMonthly: 30,
          otherMonthly: 90,
        },
        assets: {
          checkingBuffer: 1800,
          cashSavings: 9000,
          financialInvestments: 12000,
          retirement: 5000,
          realEstate: 165000,
          crypto: 800,
          businessEquity: 0,
          otherAssets: 0,
        },
        liabilities: {
          mortgageBalance: 115000,
          consumerDebtBalance: 0,
          otherDebtBalance: 0,
          mortgagePaymentMonthly: 820,
          consumerDebtPaymentMonthly: 0,
          otherDebtPaymentMonthly: 0,
        },
        objectives: {
          emergencyFundTargetMonths: 6,
          investmentHorizonYears: 10,
          targetMonthlySavings: 900,
          priorities: ["emergency_fund", "long_term_investing"],
        },
        riskProfile: {
          level: "balanced",
        },
      },
    }),
  });
  const payload = await response.json();

  assert.equal(response.status, 201);
  assert.equal(payload.data.household.owner.email, "wizard@example.com");
  assert.equal(payload.data.household.currentProfileVersion, 1);
  assert.equal(payload.data.bilan.summary.keyNumbers.monthlyIncome, 5150);
  assert.equal(payload.data.actionPlan.version, "action-plan-v1");
  assert.deepEqual(payload.data.simulations, []);
});

test("household, profile and bilan endpoints support the first bilan slice", async (context) => {
  const harness = await startHarness();
  context.after(async () => harness.cleanup());

  const createHouseholdResponse = await fetch(`${harness.baseUrl}/api/v1/households`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
    },
    body: JSON.stringify({
      label: "Foyer Martin",
      ownerEmail: "martin@example.com",
    }),
  });
  const createdHouseholdPayload = await createHouseholdResponse.json();
  const householdId = createdHouseholdPayload.data.household.id;

  assert.equal(createHouseholdResponse.status, 201);
  assert.equal(createdHouseholdPayload.data.owner.email, "martin@example.com");
  assert.equal(createdHouseholdPayload.data.currentProfileVersion, null);

  const createProfileResponse = await fetch(
    `${harness.baseUrl}/api/v1/households/${householdId}/profile-versions`,
    {
      method: "POST",
      headers: {
        "content-type": "application/json",
      },
      body: JSON.stringify({
        changeReason: "Initial patrimonial input",
        patch: {
          household: {
            adultsCount: 2,
            dependentsCount: 1,
            housingStatus: "owner",
          },
          employment: {
            primaryStatus: "employee",
            incomeStability: "stable",
          },
          incomes: {
            salaryNetMonthly: 5200,
            selfEmployedNetMonthly: 0,
            rentalNetMonthly: 350,
            pensionNetMonthly: 0,
            benefitsNetMonthly: 0,
            otherNetMonthly: 150,
          },
          expenses: {
            housingMonthly: 1250,
            livingMonthly: 980,
            insuranceMonthly: 140,
            transportMonthly: 220,
            educationMonthly: 120,
            taxesMonthly: 280,
            leisureMonthly: 200,
            subscriptionsMonthly: 45,
            otherMonthly: 110,
          },
          assets: {
            checkingBuffer: 2500,
            cashSavings: 14000,
            financialInvestments: 21000,
            retirement: 12000,
            realEstate: 180000,
            crypto: 1500,
            businessEquity: 0,
            otherAssets: 0,
          },
          liabilities: {
            mortgageBalance: 128000,
            consumerDebtBalance: 0,
            otherDebtBalance: 0,
            mortgagePaymentMonthly: 890,
            consumerDebtPaymentMonthly: 0,
            otherDebtPaymentMonthly: 0,
          },
          objectives: {
            emergencyFundTargetMonths: 6,
            investmentHorizonYears: 10,
            targetMonthlySavings: 1000,
            priorities: ["emergency_fund", "long_term_investing"],
          },
        },
      }),
    },
  );
  const createdProfilePayload = await createProfileResponse.json();

  assert.equal(createProfileResponse.status, 201);
  assert.equal(createdProfilePayload.data.versionNo, 1);
  assert.equal(createdProfilePayload.data.data.assets.cashSavings, 14000);
  assert.equal(createdProfilePayload.data.data.household.housingStatus, "owner");

  const createBilanResponse = await fetch(`${harness.baseUrl}/api/v1/households/${householdId}/bilans`, {
    method: "POST",
  });
  const createdBilanPayload = await createBilanResponse.json();

  assert.equal(createBilanResponse.status, 201);
  assert.equal(createdBilanPayload.data.engineVersion, "bilan-v1");
  assert.equal(createdBilanPayload.data.summary.keyNumbers.monthlyIncome, 5700);
  assert.equal(createdBilanPayload.data.summary.keyNumbers.monthlySavingsCapacity, 1465);
  assert.equal(createdBilanPayload.data.restitution.cards.length, 4);
  assert.equal(createdBilanPayload.data.scores.length, 2);
  assert.match(createdBilanPayload.data.restitution.decisionGuide.situationReading, /reserve|situation/i);
  assert.ok(createdBilanPayload.data.restitution.globalOverview.globalScore.value > 0);
  assert.ok(createdBilanPayload.data.restitution.globalOverview.opportunities.length >= 1);
  assert.ok(createdBilanPayload.data.restitution.decisionGuide.weaknesses.length >= 1);
  assert.ok(createdBilanPayload.data.restitution.decisionGuide.recommendedActions.length >= 1);
  assert.ok(
    createdBilanPayload.data.recommendations.some(
      (recommendation) => recommendation.key === "build_emergency_fund",
    ),
  );
  assert.ok(
    createdBilanPayload.data.recommendations.some(
      (recommendation) => recommendation.key === "pea_vs_life_insurance",
    ),
  );
  assert.equal(createdBilanPayload.data.comparisonToPrevious, null);

  const latestBilanResponse = await fetch(
    `${harness.baseUrl}/api/v1/households/${householdId}/bilans/latest`,
  );
  const latestBilanPayload = await latestBilanResponse.json();

  assert.equal(latestBilanResponse.status, 200);
  assert.equal(latestBilanPayload.data.summary.keyNumbers.debtRatio, 0.1561);
  assert.equal(latestBilanPayload.data.analysis.globalStatus, "a_consolider");
  assert.ok(
    latestBilanPayload.data.metrics.some((metric) => metric.key === "emergency_fund_months"),
  );
  assert.ok(
    latestBilanPayload.data.scores.some((score) => score.key === "investment_readiness_score"),
  );
  assert.ok(latestBilanPayload.data.restitution.priorityActions.length >= 1);
  assert.ok(latestBilanPayload.data.restitution.decisionGuide.nextSteps.length >= 1);
  assert.ok(["a_stabiliser", "en_consolidation", "equilibre", "optimise"].includes(
    latestBilanPayload.data.restitution.globalOverview.positioning.key,
  ));
  assert.ok(
    latestBilanPayload.data.restitution.globalOverview.projection.wealth.projectedNetWorth >=
      latestBilanPayload.data.summary.keyNumbers.netWorth,
  );
  assert.ok(
    latestBilanPayload.data.restitution.decisionGuide.pedagogy.calculationLimits.length >= 3,
  );

  const createSimulationResponse = await fetch(
    `${harness.baseUrl}/api/v1/households/${householdId}/simulations`,
    {
      method: "POST",
      headers: {
        "content-type": "application/json",
      },
      body: JSON.stringify({
        scenarioKey: "expense_reduction",
        inputs: {
          expenseField: "leisureMonthly",
          monthlyReduction: 80,
        },
      }),
    },
  );
  const createdSimulationPayload = await createSimulationResponse.json();

  assert.equal(createSimulationResponse.status, 201);
  assert.equal(createdSimulationPayload.data.scenarioKey, "expense_reduction");
  assert.equal(createdSimulationPayload.data.result.options.length, 1);
  assert.equal(createdSimulationPayload.data.summary.recommendedOptionKey, "reduced_expense");
  assert.equal(
    createdSimulationPayload.data.result.decisionGuide.recommendedOption.key,
    "reduced_expense",
  );
  assert.ok(
    createdSimulationPayload.data.result.options[0].interpretation.preferableWhen.length > 0,
  );
  assert.equal(
    createdSimulationPayload.data.result.options[0].comparison.metricMap.monthly_savings_capacity.delta,
    80,
  );

  const listSimulationsResponse = await fetch(
    `${harness.baseUrl}/api/v1/households/${householdId}/simulations`,
  );
  const listedSimulationsPayload = await listSimulationsResponse.json();

  assert.equal(listSimulationsResponse.status, 200);
  assert.equal(listedSimulationsPayload.data.length, 1);

  const simulationId = createdSimulationPayload.data.id;
  const getSimulationResponse = await fetch(
    `${harness.baseUrl}/api/v1/households/${householdId}/simulations/${simulationId}`,
  );
  const fetchedSimulationPayload = await getSimulationResponse.json();

  assert.equal(getSimulationResponse.status, 200);
  assert.equal(fetchedSimulationPayload.data.id, simulationId);
  assert.equal(fetchedSimulationPayload.data.summary.decisionHint.length > 0, true);
  assert.ok(fetchedSimulationPayload.data.result.pedagogy.calculationLimits.length > 0);

  const actionPlanResponse = await fetch(
    `${harness.baseUrl}/api/v1/households/${householdId}/action-plan`,
  );
  const actionPlanPayload = await actionPlanResponse.json();

  assert.equal(actionPlanResponse.status, 200);
  assert.equal(actionPlanPayload.data.version, "action-plan-v1");
  assert.equal(actionPlanPayload.data.sections.length, 3);
  assert.ok(actionPlanPayload.data.topActions.length >= 1);
  assert.equal(actionPlanPayload.data.trajectoryComparison.version, "trajectory-comparison-v1");
  assert.equal(actionPlanPayload.data.trajectoryComparison.trajectories.length, 2);
  assert.ok(actionPlanPayload.data.trajectoryComparison.deltas.projectedScore >= 0);
  assert.ok(actionPlanPayload.data.trajectoryComparison.summary.length > 0);
  assert.ok(
    actionPlanPayload.data.actions.some((action) => action.sourceType === "simulation_recommendation"),
  );
  assert.ok(
    actionPlanPayload.data.actions.some((action) => action.sourceType === "bilan_recommendation"),
  );

  const bilanHistoryResponse = await fetch(`${harness.baseUrl}/api/v1/households/${householdId}/bilans`);
  const bilanHistoryPayload = await bilanHistoryResponse.json();

  assert.equal(bilanHistoryResponse.status, 200);
  assert.equal(bilanHistoryPayload.data.length, 1);
  assert.equal(bilanHistoryPayload.data[0].summary.keyNumbers.netWorth, 103000);
});

async function startHarness(overrides = {}) {
  const tempDirectory = fs.mkdtempSync(path.join(os.tmpdir(), "wealth-platform-"));
  const databaseFile = path.join(tempDirectory, "test.sqlite");
  const app = createApp({
    nodeEnv: "test",
    port: 0,
    databaseFile,
    autoMigrate: true,
    ...overrides,
  });

  await app.ready;

  await new Promise((resolve) => {
    app.server.listen(0, "127.0.0.1", resolve);
  });

  const address = app.server.address();
  const baseUrl = `http://127.0.0.1:${address.port}`;

  return {
    baseUrl,
    async cleanup() {
      await app.close();
      fs.rmSync(tempDirectory, { recursive: true, force: true });
    },
  };
}
