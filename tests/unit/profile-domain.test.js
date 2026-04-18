import assert from "node:assert/strict";
import test from "node:test";

import {
  buildNextProfileData,
  createEmptyProfile,
  createProfileVersionDraft,
} from "#domain/index.js";

test("buildNextProfileData merges a patch on top of the enriched profile", () => {
  const currentProfile = createEmptyProfile();
  const nextProfile = buildNextProfileData(currentProfile, {
    household: {
      adultsCount: 2,
      dependentsCount: 1,
    },
    employment: {
      primaryStatus: "mixed",
    },
    incomes: {
      salaryNetMonthly: 5200,
      rentalNetMonthly: 450,
    },
    expenses: {
      housingMonthly: 1250,
      livingMonthly: 900,
      taxesMonthly: 350,
    },
    liabilities: {
      mortgagePaymentMonthly: 780,
    },
    objectives: {
      priorities: ["emergency_fund", "home_purchase"],
    },
  });

  assert.equal(nextProfile.household.adultsCount, 2);
  assert.equal(nextProfile.household.housingStatus, "tenant");
  assert.equal(nextProfile.employment.primaryStatus, "mixed");
  assert.equal(nextProfile.incomes.salaryNetMonthly, 5200);
  assert.equal(nextProfile.incomes.rentalNetMonthly, 450);
  assert.equal(nextProfile.expenses.housingMonthly, 1250);
  assert.equal(nextProfile.liabilities.mortgagePaymentMonthly, 780);
  assert.deepEqual(nextProfile.objectives.priorities, ["emergency_fund", "home_purchase"]);
});

test("buildNextProfileData rejects unknown top-level fields", () => {
  assert.throws(
    () =>
      buildNextProfileData(createEmptyProfile(), {
        unsupportedSection: {},
      }),
    /Unknown fields in 'profile'/,
  );
});

test("createProfileVersionDraft increments the version and hashes the normalized profile", () => {
  const profileVersion = createProfileVersionDraft(
    {
      householdId: "household-1",
      currentData: createEmptyProfile(),
      patch: {
        assets: {
          cashSavings: 15000,
          checkingBuffer: 3000,
        },
      },
      previousVersionNo: 2,
      changeReason: "Updated liquid assets",
      effectiveAt: "2026-04-15T09:00:00.000Z",
    },
    {
      createId: () => "profile-version-3",
    },
  );

  assert.equal(profileVersion.id, "profile-version-3");
  assert.equal(profileVersion.versionNo, 3);
  assert.equal(profileVersion.data.assets.cashSavings, 15000);
  assert.equal(profileVersion.data.assets.checkingBuffer, 3000);
  assert.match(profileVersion.dataHash, /^[a-f0-9]{64}$/);
});
