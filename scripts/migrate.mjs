import { loadConfig } from "#api/config.js";
import { createPersistence } from "#api/infrastructure/persistence/create-persistence.js";

const config = loadConfig();
const persistence = createPersistence(config);

try {
  const state = await persistence.migrate();

  console.log(
    JSON.stringify(
      {
        driver: persistence.driver,
        target: persistence.targetDescription,
        appliedMigrations: state.appliedMigrations,
        appliedNow: state.appliedNow,
      },
      null,
      2,
    ),
  );
} finally {
  await persistence.close();
}
