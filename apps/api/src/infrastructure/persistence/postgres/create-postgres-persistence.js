import { PostgresBilanRepository } from "#api/infrastructure/persistence/postgres/bilan-repository.js";
import { PostgresHouseholdRepository } from "#api/infrastructure/persistence/postgres/household-repository.js";
import {
  getPostgresMigrationState,
  runPostgresMigrations,
} from "#api/infrastructure/persistence/postgres/migrator.js";
import { PostgresSimulationRepository } from "#api/infrastructure/persistence/postgres/simulation-repository.js";

export function createPostgresPersistence(config) {
  const targetDescription = redactDatabaseUrl(config.databaseUrl);
  let runtimePromise = null;

  async function getRuntime() {
    if (!runtimePromise) {
      runtimePromise = initializeRuntime(config);
    }

    return runtimePromise;
  }

  const repositories = createRepositoryFacade(getRuntime);

  return {
    driver: "postgres",
    targetDescription,
    repositories,
    async migrate() {
      const runtime = await getRuntime();

      return runPostgresMigrations({
        pool: runtime.pool,
        migrationsDir: config.postgresMigrationsDir,
      });
    },
    async getMigrationState() {
      const runtime = await getRuntime();
      return getPostgresMigrationState(runtime.pool);
    },
    async assertReady() {
      const runtime = await getRuntime();
      await runtime.pool.query("SELECT 1");
    },
    async getHealthDetails() {
      const runtime = await getRuntime();
      return {
        status: "up",
        driver: "postgres",
        host: runtime.connection.host,
        database: runtime.connection.database,
        sslMode: config.databaseSslMode,
      };
    },
    async close() {
      if (!runtimePromise) {
        return;
      }

      runtimePromise = null;

      try {
        const runtime = await runtimePromise;
        await runtime.pool.end();
      } catch {
        // Nothing to close if initialization failed before the pool was created.
      }
    },
  };
}

function createRepositoryFacade(getRuntime) {
  return {
    household: {
      createHouseholdWithOwner(payload) {
        return delegate(getRuntime, "household", "createHouseholdWithOwner", [payload]);
      },
      findHouseholdById(householdId) {
        return delegate(getRuntime, "household", "findHouseholdById", [householdId]);
      },
      findHouseholdByReference(reference) {
        return delegate(getRuntime, "household", "findHouseholdByReference", [reference]);
      },
      findOwnerByHouseholdId(householdId) {
        return delegate(getRuntime, "household", "findOwnerByHouseholdId", [householdId]);
      },
      findUserByEmail(householdId, email) {
        return delegate(getRuntime, "household", "findUserByEmail", [householdId, email]);
      },
      ensureUser(payload) {
        return delegate(getRuntime, "household", "ensureUser", [payload]);
      },
      getCurrentProfileVersion(householdId) {
        return delegate(getRuntime, "household", "getCurrentProfileVersion", [householdId]);
      },
      listProfileVersions(householdId) {
        return delegate(getRuntime, "household", "listProfileVersions", [householdId]);
      },
      createProfileVersion(profileVersion) {
        return delegate(getRuntime, "household", "createProfileVersion", [profileVersion]);
      },
      getNextProfileVersionNo(householdId) {
        return delegate(getRuntime, "household", "getNextProfileVersionNo", [householdId]);
      },
      countHouseholds() {
        return delegate(getRuntime, "household", "countHouseholds", []);
      },
    },
    bilan: {
      saveBilanComputation(payload) {
        return delegate(getRuntime, "bilan", "saveBilanComputation", [payload]);
      },
      getLatestBilanSnapshot(householdId) {
        return delegate(getRuntime, "bilan", "getLatestBilanSnapshot", [householdId]);
      },
      listBilanSnapshotPreviews(householdId) {
        return delegate(getRuntime, "bilan", "listBilanSnapshotPreviews", [householdId]);
      },
      findLatestBilanSnapshotPreview(householdId) {
        return delegate(getRuntime, "bilan", "findLatestBilanSnapshotPreview", [householdId]);
      },
      getBilanSnapshotPreviewById(snapshotId) {
        return delegate(getRuntime, "bilan", "getBilanSnapshotPreviewById", [snapshotId]);
      },
      getBilanSnapshotById(snapshotId) {
        return delegate(getRuntime, "bilan", "getBilanSnapshotById", [snapshotId]);
      },
    },
    simulation: {
      createSimulationRun(payload) {
        return delegate(getRuntime, "simulation", "createSimulationRun", [payload]);
      },
      listSimulationPreviews(householdId) {
        return delegate(getRuntime, "simulation", "listSimulationPreviews", [householdId]);
      },
      listSimulationRuns(householdId) {
        return delegate(getRuntime, "simulation", "listSimulationRuns", [householdId]);
      },
      getSimulationRunById(householdId, simulationId) {
        return delegate(getRuntime, "simulation", "getSimulationRunById", [householdId, simulationId]);
      },
    },
  };
}

async function delegate(getRuntime, repositoryKey, methodName, args) {
  const runtime = await getRuntime();
  return runtime.repositories[repositoryKey][methodName](...args);
}

async function initializeRuntime(config) {
  if (!config.databaseUrl) {
    throw new Error("WEALTH_DATABASE_URL must be set when WEALTH_DATABASE_DRIVER=postgres.");
  }

  const { Pool } = await importPgModule();
  const connection = parseDatabaseUrl(config.databaseUrl);
  const pool = new Pool({
    connectionString: config.databaseUrl,
    ssl: resolveSslConfig(config.databaseSslMode),
  });

  return {
    pool,
    connection,
    repositories: {
      household: new PostgresHouseholdRepository(pool),
      bilan: new PostgresBilanRepository(pool),
      simulation: new PostgresSimulationRepository(pool),
    },
  };
}

async function importPgModule() {
  try {
    return await import("pg");
  } catch (error) {
    throw new Error(
      `Unable to load the 'pg' package. Run 'npm install' before using PostgreSQL. ${error.message}`,
    );
  }
}

function resolveSslConfig(databaseSslMode) {
  switch (databaseSslMode) {
    case "disable":
      return false;
    case "require":
      return {
        rejectUnauthorized: false,
      };
    default:
      return undefined;
  }
}

function parseDatabaseUrl(databaseUrl) {
  try {
    const parsedUrl = new URL(databaseUrl);

    return {
      host: parsedUrl.hostname,
      database: parsedUrl.pathname.replace(/^\//, ""),
    };
  } catch {
    return {
      host: "unknown",
      database: "unknown",
    };
  }
}

function redactDatabaseUrl(databaseUrl) {
  if (!databaseUrl) {
    return "WEALTH_DATABASE_URL not set";
  }

  try {
    const parsedUrl = new URL(databaseUrl);

    if (parsedUrl.username) {
      parsedUrl.username = "***";
    }

    if (parsedUrl.password) {
      parsedUrl.password = "***";
    }

    return parsedUrl.toString();
  } catch {
    return "invalid WEALTH_DATABASE_URL";
  }
}
