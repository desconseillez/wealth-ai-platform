import { assertPersistenceAdapter } from "#api/infrastructure/persistence/contracts.js";
import { createPostgresPersistence } from "#api/infrastructure/persistence/postgres/create-postgres-persistence.js";
import { createSqlitePersistence } from "#api/infrastructure/persistence/sqlite/create-sqlite-persistence.js";

export function createPersistence(config) {
  switch (config.databaseDriver) {
    case "sqlite":
      return assertPersistenceAdapter(createSqlitePersistence(config));
    case "postgres":
      return assertPersistenceAdapter(createPostgresPersistence(config));
    default:
      throw new Error(`Unsupported persistence driver '${config.databaseDriver}'.`);
  }
}
