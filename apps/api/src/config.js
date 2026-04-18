import path from "node:path";

import {
  normalizeEmail,
  normalizeHouseholdReference,
  normalizeOptionalLabel,
} from "#domain/index.js";

const DEFAULT_PORT = 3000;
const DEFAULT_DATABASE_DRIVER = "sqlite";
const DEFAULT_DATABASE_FILE = "./data/wealth-mvp.sqlite";

export function loadConfig(overrides = {}) {
  const nodeEnv = overrides.nodeEnv ?? process.env.NODE_ENV ?? "development";
  const portCandidate = overrides.port ?? process.env.PORT ?? DEFAULT_PORT;
  const driverCandidate =
    overrides.databaseDriver ?? process.env.WEALTH_DATABASE_DRIVER ?? DEFAULT_DATABASE_DRIVER;
  const databaseCandidate =
    overrides.databaseFile ?? process.env.WEALTH_DATABASE_FILE ?? DEFAULT_DATABASE_FILE;
  const databaseUrlCandidate =
    overrides.databaseUrl ?? process.env.WEALTH_DATABASE_URL ?? null;
  const databaseSslCandidate =
    overrides.databaseSslMode ??
    process.env.WEALTH_DATABASE_SSL ??
    (nodeEnv === "production" ? "require" : "disable");
  const autoMigrateCandidate =
    overrides.autoMigrate ?? process.env.WEALTH_AUTO_MIGRATE ?? "true";
  const protectAdminEndpointsCandidate =
    overrides.protectAdminEndpoints ??
    process.env.WEALTH_PROTECT_ADMIN_ENDPOINTS ??
    (nodeEnv === "production");
  const bootstrapDemoCandidate =
    overrides.bootstrapDemo ??
    process.env.WEALTH_BOOTSTRAP_DEMO ??
    (nodeEnv === "production");
  const adminTokenCandidate =
    overrides.adminToken ?? process.env.WEALTH_ADMIN_TOKEN ?? null;
  const demoReferenceCandidate =
    overrides.demoReference ?? process.env.WEALTH_DEMO_REFERENCE ?? "DEMO-FR-001";
  const demoLabelCandidate =
    overrides.demoLabel ?? process.env.WEALTH_DEMO_LABEL ?? "Foyer de demonstration";
  const demoOwnerEmailCandidate =
    overrides.demoOwnerEmail ?? process.env.WEALTH_DEMO_OWNER_EMAIL ?? "demo@example.com";

  return {
    nodeEnv,
    isProduction: nodeEnv === "production",
    port: normalizePort(portCandidate),
    databaseDriver: normalizeDatabaseDriver(driverCandidate),
    databaseFile: path.resolve(process.cwd(), databaseCandidate),
    databaseUrl: normalizeOptionalString(databaseUrlCandidate),
    databaseSslMode: normalizeDatabaseSslMode(databaseSslCandidate),
    autoMigrate: normalizeBoolean(autoMigrateCandidate),
    adminToken: normalizeOptionalString(adminTokenCandidate),
    protectAdminEndpoints: normalizeBoolean(protectAdminEndpointsCandidate),
    bootstrapDemo: normalizeBoolean(bootstrapDemoCandidate),
    demoHousehold: {
      reference: normalizeHouseholdReference(demoReferenceCandidate),
      label: normalizeOptionalLabel(demoLabelCandidate) ?? "Foyer de demonstration",
      ownerEmail: normalizeEmail(demoOwnerEmailCandidate, "WEALTH_DEMO_OWNER_EMAIL"),
    },
    webAppDir: path.resolve(process.cwd(), "apps", "web"),
    sqliteMigrationsDir: path.resolve(process.cwd(), "db", "sqlite", "migrations"),
    postgresMigrationsDir: path.resolve(process.cwd(), "db", "postgres", "migrations"),
  };
}

function normalizePort(value) {
  const parsed = Number(value);

  if (!Number.isInteger(parsed) || parsed < 0 || parsed > 65535) {
    throw new Error(`Invalid PORT value: ${value}`);
  }

  return parsed;
}

function normalizeBoolean(value) {
  if (typeof value === "boolean") {
    return value;
  }

  if (typeof value !== "string") {
    return Boolean(value);
  }

  return ["1", "true", "yes", "on"].includes(value.trim().toLowerCase());
}

function normalizeDatabaseDriver(value) {
  const candidate = String(value ?? "")
    .trim()
    .toLowerCase();

  if (!["sqlite", "postgres"].includes(candidate)) {
    throw new Error(`Invalid WEALTH_DATABASE_DRIVER value: ${value}`);
  }

  return candidate;
}

function normalizeDatabaseSslMode(value) {
  const candidate = String(value ?? "")
    .trim()
    .toLowerCase();

  if (!["disable", "require", "auto"].includes(candidate)) {
    throw new Error(`Invalid WEALTH_DATABASE_SSL value: ${value}`);
  }

  return candidate;
}

function normalizeOptionalString(value) {
  if (value === null || value === undefined) {
    return null;
  }

  const normalizedValue = String(value).trim();

  return normalizedValue.length > 0 ? normalizedValue : null;
}
