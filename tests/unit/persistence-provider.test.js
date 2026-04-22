import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

import { loadConfig } from "#api/config.js";
import { createPersistence } from "#api/infrastructure/persistence/create-persistence.js";

test("createPersistence returns the sqlite adapter for local execution", async (context) => {
  const tempDirectory = fs.mkdtempSync(path.join(os.tmpdir(), "wealth-persistence-"));
  const databaseFile = path.join(tempDirectory, "adapter.sqlite");
  const config = loadConfig({
    databaseDriver: "sqlite",
    databaseFile,
    autoMigrate: false,
  });
  const persistence = createPersistence(config);

  context.after(async () => {
    await persistence.close();
    fs.rmSync(tempDirectory, { recursive: true, force: true });
  });

  assert.equal(persistence.driver, "sqlite");
  assert.equal(persistence.targetDescription, databaseFile);
  assert.deepEqual(Object.keys(persistence.repositories).sort(), [
    "bilan",
    "household",
    "simulation",
  ]);
  const healthDetails = await persistence.getHealthDetails();
  assert.equal(healthDetails.file, databaseFile);
});

test("createPersistence exposes a lazy postgres adapter for production deployment", async (context) => {
  const config = loadConfig({
    databaseDriver: "postgres",
    databaseUrl: "postgresql://wealth_user:super-secret@localhost:5432/wealth_prod",
    databaseSslMode: "require",
  });
  const persistence = createPersistence(config);

  context.after(async () => {
    await persistence.close();
  });

  assert.equal(persistence.driver, "postgres");
  assert.match(persistence.targetDescription, /postgresql:\/\/\*\*\*:\*\*\*@localhost:5432\/wealth_prod/);
  assert.deepEqual(Object.keys(persistence.repositories).sort(), [
    "bilan",
    "household",
    "simulation",
  ]);
});
