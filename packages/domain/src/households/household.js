import { AppError } from "#shared/errors.js";
import { isPlainObject } from "#shared/object.js";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const HOUSEHOLD_REFERENCE_PATTERN = /^[A-Z0-9-]{6,32}$/;

export function normalizeEmail(value, fieldName = "ownerEmail") {
  if (typeof value !== "string") {
    throw new AppError(`'${fieldName}' must be a string.`, {
      code: "invalid_email",
      statusCode: 422,
    });
  }

  const normalized = value.trim().toLowerCase();

  if (!EMAIL_PATTERN.test(normalized)) {
    throw new AppError(`'${fieldName}' must be a valid email address.`, {
      code: "invalid_email",
      statusCode: 422,
    });
  }

  return normalized;
}

export function normalizeHouseholdReference(value) {
  if (value === undefined || value === null || value === "") {
    return null;
  }

  if (typeof value !== "string") {
    throw new AppError("'reference' must be a string.", {
      code: "invalid_reference",
      statusCode: 422,
    });
  }

  const normalized = value.trim().toUpperCase();

  if (!HOUSEHOLD_REFERENCE_PATTERN.test(normalized)) {
    throw new AppError(
      "'reference' must contain 6 to 32 characters using A-Z, 0-9 or '-'.",
      {
        code: "invalid_reference",
        statusCode: 422,
      },
    );
  }

  return normalized;
}

export function normalizeOptionalLabel(value) {
  if (value === undefined || value === null) {
    return null;
  }

  if (typeof value !== "string") {
    throw new AppError("'label' must be a string.", {
      code: "invalid_label",
      statusCode: 422,
    });
  }

  const normalized = value.trim();

  if (normalized.length === 0) {
    return null;
  }

  if (normalized.length > 120) {
    throw new AppError("'label' cannot exceed 120 characters.", {
      code: "invalid_label",
      statusCode: 422,
    });
  }

  return normalized;
}

export function createHouseholdDraft(input, { generateReference }) {
  if (!isPlainObject(input)) {
    throw new AppError("Household payload must be a JSON object.", {
      code: "invalid_household_payload",
      statusCode: 422,
    });
  }

  if (typeof generateReference !== "function") {
    throw new AppError("A household reference generator is required.", {
      code: "missing_reference_generator",
      statusCode: 500,
    });
  }

  return {
    reference: normalizeHouseholdReference(input.reference) ?? generateReference(),
    label: normalizeOptionalLabel(input.label),
    ownerEmail: normalizeEmail(input.ownerEmail),
  };
}
