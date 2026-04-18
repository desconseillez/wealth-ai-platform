import { SqliteBilanRepository } from "#api/infrastructure/sqlite/bilan-repository.js";
import { openDatabase } from "#api/infrastructure/sqlite/database.js";
import { SqliteHouseholdRepository } from "#api/infrastructure/sqlite/household-repository.js";
import { getMigrationState, runSqliteMigrations } from "#api/infrastructure/sqlite/migrator.js";
import { SqliteSimulationRepository } from "#api/infrastructure/sqlite/simulation-repository.js";

export function createSqlitePersistence(config) {
  const database = openDatabase(config.databaseFile);
  const householdRepository = new SqliteHouseholdRepository(database);
  const bilanRepository = new SqliteBilanRepository(database);
  const simulationRepository = new SqliteSimulationRepository(database);

  return {
    driver: "sqlite",
    targetDescription: config.databaseFile,
    repositories: {
      household: householdRepository,
      bilan: bilanRepository,
      simulation: simulationRepository,
    },
    migrate() {
      return runSqliteMigrations({
        database,
        migrationsDir: config.sqliteMigrationsDir,
      });
    },
    getMigrationState() {
      return getMigrationState(database);
    },
    assertReady() {
      database.prepare("SELECT 1").get();
    },
    getHealthDetails() {
      return {
        status: "up",
        driver: "sqlite",
        file: config.databaseFile,
      };
    },
    close() {
      database.close();
    },
  };
}
