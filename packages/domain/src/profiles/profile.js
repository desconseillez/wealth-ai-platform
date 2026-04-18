import { AppError } from "#shared/errors.js";
import { createJsonHash } from "#shared/hash.js";
import { deepMerge, isPlainObject } from "#shared/object.js";

const PROFILE_TOP_LEVEL_KEYS = [
  "household",
  "employment",
  "incomes",
  "expenses",
  "assets",
  "liabilities",
  "objectives",
  "riskProfile",
];

const HOUSEHOLD_SECTION_KEYS = [
  "maritalStatus",
  "taxResidency",
  "adultsCount",
  "dependentsCount",
  "housingStatus",
];
const EMPLOYMENT_SECTION_KEYS = ["primaryStatus", "incomeStability"];
const INCOME_SECTION_KEYS = [
  "salaryNetMonthly",
  "selfEmployedNetMonthly",
  "rentalNetMonthly",
  "pensionNetMonthly",
  "benefitsNetMonthly",
  "otherNetMonthly",
];
const EXPENSE_SECTION_KEYS = [
  "housingMonthly",
  "livingMonthly",
  "insuranceMonthly",
  "transportMonthly",
  "educationMonthly",
  "taxesMonthly",
  "leisureMonthly",
  "subscriptionsMonthly",
  "otherMonthly",
];
const ASSET_SECTION_KEYS = [
  "checkingBuffer",
  "cashSavings",
  "financialInvestments",
  "retirement",
  "realEstate",
  "crypto",
  "businessEquity",
  "otherAssets",
];
const LIABILITY_SECTION_KEYS = [
  "mortgageBalance",
  "consumerDebtBalance",
  "otherDebtBalance",
  "mortgagePaymentMonthly",
  "consumerDebtPaymentMonthly",
  "otherDebtPaymentMonthly",
];
const OBJECTIVE_SECTION_KEYS = [
  "emergencyFundTargetMonths",
  "investmentHorizonYears",
  "targetMonthlySavings",
  "priorities",
];
const RISK_SECTION_KEYS = ["level"];

const MARITAL_STATUSES = ["single", "married", "civil_union", "divorced", "widowed"];
const HOUSING_STATUSES = ["owner", "tenant", "free_lodging"];
const EMPLOYMENT_STATUSES = ["employee", "self_employed", "retired", "mixed", "other"];
const INCOME_STABILITY_LEVELS = ["stable", "variable", "transitional"];
const RISK_LEVELS = ["prudent", "balanced", "dynamic"];
export const PROFILE_SOURCES = ["user_declared", "advisor_declared", "system_import"];

export function createEmptyProfile() {
  return {
    household: {
      maritalStatus: "single",
      taxResidency: "FR",
      adultsCount: 1,
      dependentsCount: 0,
      housingStatus: "tenant",
    },
    employment: {
      primaryStatus: "employee",
      incomeStability: "stable",
    },
    incomes: {
      salaryNetMonthly: 0,
      selfEmployedNetMonthly: 0,
      rentalNetMonthly: 0,
      pensionNetMonthly: 0,
      benefitsNetMonthly: 0,
      otherNetMonthly: 0,
    },
    expenses: {
      housingMonthly: 0,
      livingMonthly: 0,
      insuranceMonthly: 0,
      transportMonthly: 0,
      educationMonthly: 0,
      taxesMonthly: 0,
      leisureMonthly: 0,
      subscriptionsMonthly: 0,
      otherMonthly: 0,
    },
    assets: {
      checkingBuffer: 0,
      cashSavings: 0,
      financialInvestments: 0,
      retirement: 0,
      realEstate: 0,
      crypto: 0,
      businessEquity: 0,
      otherAssets: 0,
    },
    liabilities: {
      mortgageBalance: 0,
      consumerDebtBalance: 0,
      otherDebtBalance: 0,
      mortgagePaymentMonthly: 0,
      consumerDebtPaymentMonthly: 0,
      otherDebtPaymentMonthly: 0,
    },
    objectives: {
      emergencyFundTargetMonths: 6,
      investmentHorizonYears: 8,
      targetMonthlySavings: 0,
      priorities: [],
    },
    riskProfile: {
      level: "balanced",
    },
  };
}

export function normalizeProfileData(input) {
  if (input === undefined || input === null) {
    return createEmptyProfile();
  }

  if (!isPlainObject(input)) {
    throw new AppError("'data' must be a JSON object.", {
      code: "invalid_profile_data",
      statusCode: 422,
    });
  }

  assertAllowedKeys(input, PROFILE_TOP_LEVEL_KEYS, "profile");
  const defaults = createEmptyProfile();

  return {
    household: normalizeHouseholdSection(input.household ?? defaults.household),
    employment: normalizeEmploymentSection(input.employment ?? defaults.employment),
    incomes: normalizeIncomeSection(input.incomes ?? defaults.incomes),
    expenses: normalizeExpenseSection(input.expenses ?? defaults.expenses),
    assets: normalizeAssetSection(input.assets ?? defaults.assets),
    liabilities: normalizeLiabilitySection(input.liabilities ?? defaults.liabilities),
    objectives: normalizeObjectiveSection(input.objectives ?? defaults.objectives),
    riskProfile: normalizeRiskSection(input.riskProfile ?? defaults.riskProfile),
  };
}

export function buildNextProfileData(currentData, patch) {
  if (!isPlainObject(patch)) {
    throw new AppError("'patch' must be a JSON object.", {
      code: "invalid_profile_patch",
      statusCode: 422,
    });
  }

  const base = normalizeProfileData(currentData ?? createEmptyProfile());
  const merged = deepMerge(base, patch);

  return normalizeProfileData(merged);
}

export function createProfileVersionDraft(
  {
    householdId,
    currentData,
    patch,
    previousVersionNo,
    source = "user_declared",
    createdByUserId = null,
    changeReason = null,
    effectiveAt,
  },
  { createId },
) {
  const normalizedData = buildNextProfileData(currentData, patch);
  const normalizedSource = normalizeSource(source);
  const normalizedReason = normalizeOptionalText(changeReason, "changeReason", 280);

  return {
    id: createId(),
    householdId,
    versionNo: previousVersionNo + 1,
    source: normalizedSource,
    isCurrent: true,
    effectiveAt,
    createdByUserId,
    changeReason: normalizedReason,
    dataHash: createJsonHash(normalizedData),
    data: normalizedData,
    createdAt: effectiveAt,
  };
}

function normalizeHouseholdSection(value) {
  assertPlainObjectSection(value, "profile.household", HOUSEHOLD_SECTION_KEYS);

  return {
    maritalStatus: ensureEnum(value.maritalStatus, MARITAL_STATUSES, "profile.household.maritalStatus"),
    taxResidency: ensureText(value.taxResidency, "profile.household.taxResidency", 2, 50).toUpperCase(),
    adultsCount: ensurePositiveInteger(value.adultsCount, "profile.household.adultsCount"),
    dependentsCount: ensureNonNegativeInteger(
      value.dependentsCount,
      "profile.household.dependentsCount",
    ),
    housingStatus: ensureEnum(value.housingStatus, HOUSING_STATUSES, "profile.household.housingStatus"),
  };
}

function normalizeEmploymentSection(value) {
  assertPlainObjectSection(value, "profile.employment", EMPLOYMENT_SECTION_KEYS);

  return {
    primaryStatus: ensureEnum(
      value.primaryStatus,
      EMPLOYMENT_STATUSES,
      "profile.employment.primaryStatus",
    ),
    incomeStability: ensureEnum(
      value.incomeStability,
      INCOME_STABILITY_LEVELS,
      "profile.employment.incomeStability",
    ),
  };
}

function normalizeIncomeSection(value) {
  assertPlainObjectSection(value, "profile.incomes", INCOME_SECTION_KEYS);

  return {
    salaryNetMonthly: ensureNonNegativeNumber(value.salaryNetMonthly, "profile.incomes.salaryNetMonthly"),
    selfEmployedNetMonthly: ensureNonNegativeNumber(
      value.selfEmployedNetMonthly,
      "profile.incomes.selfEmployedNetMonthly",
    ),
    rentalNetMonthly: ensureNonNegativeNumber(value.rentalNetMonthly, "profile.incomes.rentalNetMonthly"),
    pensionNetMonthly: ensureNonNegativeNumber(
      value.pensionNetMonthly,
      "profile.incomes.pensionNetMonthly",
    ),
    benefitsNetMonthly: ensureNonNegativeNumber(
      value.benefitsNetMonthly,
      "profile.incomes.benefitsNetMonthly",
    ),
    otherNetMonthly: ensureNonNegativeNumber(value.otherNetMonthly, "profile.incomes.otherNetMonthly"),
  };
}

function normalizeExpenseSection(value) {
  assertPlainObjectSection(value, "profile.expenses", EXPENSE_SECTION_KEYS);

  return {
    housingMonthly: ensureNonNegativeNumber(value.housingMonthly, "profile.expenses.housingMonthly"),
    livingMonthly: ensureNonNegativeNumber(value.livingMonthly, "profile.expenses.livingMonthly"),
    insuranceMonthly: ensureNonNegativeNumber(
      value.insuranceMonthly,
      "profile.expenses.insuranceMonthly",
    ),
    transportMonthly: ensureNonNegativeNumber(
      value.transportMonthly,
      "profile.expenses.transportMonthly",
    ),
    educationMonthly: ensureNonNegativeNumber(
      value.educationMonthly,
      "profile.expenses.educationMonthly",
    ),
    taxesMonthly: ensureNonNegativeNumber(value.taxesMonthly, "profile.expenses.taxesMonthly"),
    leisureMonthly: ensureNonNegativeNumber(value.leisureMonthly, "profile.expenses.leisureMonthly"),
    subscriptionsMonthly: ensureNonNegativeNumber(
      value.subscriptionsMonthly,
      "profile.expenses.subscriptionsMonthly",
    ),
    otherMonthly: ensureNonNegativeNumber(value.otherMonthly, "profile.expenses.otherMonthly"),
  };
}

function normalizeAssetSection(value) {
  assertPlainObjectSection(value, "profile.assets", ASSET_SECTION_KEYS);

  return {
    checkingBuffer: ensureNonNegativeNumber(value.checkingBuffer, "profile.assets.checkingBuffer"),
    cashSavings: ensureNonNegativeNumber(value.cashSavings, "profile.assets.cashSavings"),
    financialInvestments: ensureNonNegativeNumber(
      value.financialInvestments,
      "profile.assets.financialInvestments",
    ),
    retirement: ensureNonNegativeNumber(value.retirement, "profile.assets.retirement"),
    realEstate: ensureNonNegativeNumber(value.realEstate, "profile.assets.realEstate"),
    crypto: ensureNonNegativeNumber(value.crypto, "profile.assets.crypto"),
    businessEquity: ensureNonNegativeNumber(value.businessEquity, "profile.assets.businessEquity"),
    otherAssets: ensureNonNegativeNumber(value.otherAssets, "profile.assets.otherAssets"),
  };
}

function normalizeLiabilitySection(value) {
  assertPlainObjectSection(value, "profile.liabilities", LIABILITY_SECTION_KEYS);

  return {
    mortgageBalance: ensureNonNegativeNumber(
      value.mortgageBalance,
      "profile.liabilities.mortgageBalance",
    ),
    consumerDebtBalance: ensureNonNegativeNumber(
      value.consumerDebtBalance,
      "profile.liabilities.consumerDebtBalance",
    ),
    otherDebtBalance: ensureNonNegativeNumber(
      value.otherDebtBalance,
      "profile.liabilities.otherDebtBalance",
    ),
    mortgagePaymentMonthly: ensureNonNegativeNumber(
      value.mortgagePaymentMonthly,
      "profile.liabilities.mortgagePaymentMonthly",
    ),
    consumerDebtPaymentMonthly: ensureNonNegativeNumber(
      value.consumerDebtPaymentMonthly,
      "profile.liabilities.consumerDebtPaymentMonthly",
    ),
    otherDebtPaymentMonthly: ensureNonNegativeNumber(
      value.otherDebtPaymentMonthly,
      "profile.liabilities.otherDebtPaymentMonthly",
    ),
  };
}

function normalizeObjectiveSection(value) {
  assertPlainObjectSection(value, "profile.objectives", OBJECTIVE_SECTION_KEYS);

  return {
    emergencyFundTargetMonths: ensureNonNegativeInteger(
      value.emergencyFundTargetMonths,
      "profile.objectives.emergencyFundTargetMonths",
    ),
    investmentHorizonYears: ensureNonNegativeInteger(
      value.investmentHorizonYears,
      "profile.objectives.investmentHorizonYears",
    ),
    targetMonthlySavings: ensureNonNegativeNumber(
      value.targetMonthlySavings,
      "profile.objectives.targetMonthlySavings",
    ),
    priorities: ensureStringArray(value.priorities, "profile.objectives.priorities"),
  };
}

function normalizeRiskSection(value) {
  assertPlainObjectSection(value, "profile.riskProfile", RISK_SECTION_KEYS);

  return {
    level: ensureEnum(value.level, RISK_LEVELS, "profile.riskProfile.level"),
  };
}

function normalizeSource(value) {
  return ensureEnum(value, PROFILE_SOURCES, "profile.source");
}

function assertAllowedKeys(value, allowedKeys, context) {
  const unknownKeys = Object.keys(value).filter((key) => !allowedKeys.includes(key));

  if (unknownKeys.length > 0) {
    throw new AppError(`Unknown fields in '${context}': ${unknownKeys.join(", ")}.`, {
      code: "unknown_fields",
      statusCode: 422,
      details: { context, unknownKeys },
    });
  }
}

function assertPlainObjectSection(value, context, allowedKeys) {
  if (!isPlainObject(value)) {
    throw new AppError(`'${context}' must be an object.`, {
      code: "invalid_profile_section",
      statusCode: 422,
    });
  }

  assertAllowedKeys(value, allowedKeys, context);
}

function ensureEnum(value, allowedValues, fieldName) {
  if (typeof value !== "string") {
    throw new AppError(`'${fieldName}' must be a string.`, {
      code: "invalid_field",
      statusCode: 422,
    });
  }

  const normalized = value.trim();

  if (!allowedValues.includes(normalized)) {
    throw new AppError(`'${fieldName}' must be one of: ${allowedValues.join(", ")}.`, {
      code: "invalid_field",
      statusCode: 422,
    });
  }

  return normalized;
}

function ensureText(value, fieldName, minLength, maxLength) {
  if (typeof value !== "string") {
    throw new AppError(`'${fieldName}' must be a string.`, {
      code: "invalid_field",
      statusCode: 422,
    });
  }

  const normalized = value.trim();

  if (normalized.length < minLength || normalized.length > maxLength) {
    throw new AppError(
      `'${fieldName}' must contain between ${minLength} and ${maxLength} characters.`,
      {
        code: "invalid_field",
        statusCode: 422,
      },
    );
  }

  return normalized;
}

function ensureNonNegativeNumber(value, fieldName) {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
    throw new AppError(`'${fieldName}' must be a non-negative number.`, {
      code: "invalid_field",
      statusCode: 422,
    });
  }

  return Number(value);
}

function ensureNonNegativeInteger(value, fieldName) {
  if (!Number.isInteger(value) || value < 0) {
    throw new AppError(`'${fieldName}' must be a non-negative integer.`, {
      code: "invalid_field",
      statusCode: 422,
    });
  }

  return value;
}

function ensurePositiveInteger(value, fieldName) {
  if (!Number.isInteger(value) || value <= 0) {
    throw new AppError(`'${fieldName}' must be a positive integer.`, {
      code: "invalid_field",
      statusCode: 422,
    });
  }

  return value;
}

function ensureStringArray(value, fieldName) {
  if (!Array.isArray(value)) {
    throw new AppError(`'${fieldName}' must be an array of strings.`, {
      code: "invalid_field",
      statusCode: 422,
    });
  }

  return [...new Set(value.map((item) => ensureText(item, fieldName, 1, 80)))];
}

function normalizeOptionalText(value, fieldName, maxLength) {
  if (value === undefined || value === null) {
    return null;
  }

  if (typeof value !== "string") {
    throw new AppError(`'${fieldName}' must be a string.`, {
      code: "invalid_field",
      statusCode: 422,
    });
  }

  const normalized = value.trim();

  if (normalized.length === 0) {
    return null;
  }

  if (normalized.length > maxLength) {
    throw new AppError(`'${fieldName}' cannot exceed ${maxLength} characters.`, {
      code: "invalid_field",
      statusCode: 422,
    });
  }

  return normalized;
}
