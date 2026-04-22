export function createPersistence(config) {
  return assertPersistenceAdapter(createPersistenceAdapter(config));
}

function createPersistenceAdapter(config) {
  switch (config.databaseDriver) {
    case "sqlite":
      return createLazyAdapter(() =>
        import("#api/infrastructure/persistence/sqlite/create-sqlite-persistence.js").then(
          ({ createSqlitePersistence }) => createSqlitePersistence(config),
        ),
        {
          driver: "sqlite",
          targetDescription: config.databaseFile,
        },
      );
    case "postgres":
      return createLazyAdapter(() =>
        import("#api/infrastructure/persistence/postgres/create-postgres-persistence.js").then(
          ({ createPostgresPersistence }) => createPostgresPersistence(config),
        ),
        {
          driver: "postgres",
          targetDescription: redactDatabaseUrl(config.databaseUrl),
        },
      );
    default:
      throw new Error(`Unsupported persistence driver '${config.databaseDriver}'.`);
  }
}

import { assertPersistenceAdapter } from "#api/infrastructure/persistence/contracts.js";

function createLazyAdapter(loadAdapter, metadata) {
  let adapterPromise = null;
  const materializedRepositories = {};

  async function getAdapter() {
    if (!adapterPromise) {
      adapterPromise = Promise.resolve(loadAdapter());
    }

    return adapterPromise;
  }

  return {
    driver: metadata.driver,
    targetDescription: metadata.targetDescription,
    repositories: new Proxy(materializedRepositories, {
      get(_target, repositoryKey) {
        return createLazyRepository(getAdapter, repositoryKey);
      },
      ownKeys() {
        return ["household", "bilan", "simulation"];
      },
      getOwnPropertyDescriptor() {
        return {
          enumerable: true,
          configurable: true,
        };
      },
    }),
    async migrate() {
      const adapter = await getAdapter();
      syncMetadata(this, adapter);
      return adapter.migrate();
    },
    async getMigrationState() {
      const adapter = await getAdapter();
      syncMetadata(this, adapter);
      return adapter.getMigrationState();
    },
    async assertReady() {
      const adapter = await getAdapter();
      syncMetadata(this, adapter);
      return adapter.assertReady();
    },
    async getHealthDetails() {
      const adapter = await getAdapter();
      syncMetadata(this, adapter);
      return adapter.getHealthDetails();
    },
    async close() {
      if (!adapterPromise) {
        return;
      }

      const adapter = await getAdapter();
      syncMetadata(this, adapter);
      return adapter.close();
    },
  };
}

function createLazyRepository(getAdapter, repositoryKey) {
  return new Proxy(
    {},
    {
      get(_target, propertyKey) {
        return async (...args) => {
          const adapter = await getAdapter();
          const repository = adapter.repositories[repositoryKey];

          if (!repository || typeof repository[propertyKey] !== "function") {
            throw new Error(
              `Persistence repository '${String(repositoryKey)}' does not implement '${String(propertyKey)}'.`,
            );
          }

          return repository[propertyKey](...args);
        };
      },
    },
  );
}

function syncMetadata(lazyAdapter, adapter) {
  lazyAdapter.driver = adapter.driver;
  lazyAdapter.targetDescription = adapter.targetDescription;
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
