import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";

import { createApp } from "#api/app.js";

test("web shell is served from the application root", async (context) => {
  const harness = await startHarness({
    bootstrapDemo: true,
  });
  context.after(async () => harness.cleanup());

  const response = await fetch(`${harness.baseUrl}/`);
  const body = await response.text();

  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type"), /text\/html/);
  assert.match(body, /Remplissez votre profil, puis lancez votre bilan/);
  assert.match(body, /Generer mon bilan/);
});

test("web assets are served for the simulations UI", async (context) => {
  const harness = await startHarness();
  context.after(async () => harness.cleanup());

  const response = await fetch(`${harness.baseUrl}/app/main.js`);
  const body = await response.text();

  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type"), /text\/javascript/);
  assert.match(body, /createApiClient/);
});

async function startHarness(overrides = {}) {
  const tempDirectory = fs.mkdtempSync(path.join(os.tmpdir(), "wealth-web-shell-"));
  const databaseFile = path.join(tempDirectory, "test.sqlite");
  const app = createApp({
    nodeEnv: "test",
    port: 0,
    databaseFile,
    autoMigrate: true,
    ...overrides,
  });

  await app.ready;

  await new Promise((resolve) => {
    app.server.listen(0, "127.0.0.1", resolve);
  });

  const address = app.server.address();
  const baseUrl = `http://127.0.0.1:${address.port}`;

  return {
    baseUrl,
    async cleanup() {
      await app.close();
      fs.rmSync(tempDirectory, { recursive: true, force: true });
    },
  };
}
