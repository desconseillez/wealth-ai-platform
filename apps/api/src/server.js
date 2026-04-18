import { createApp } from "#api/app.js";

const app = createApp();

try {
  await app.ready;

  app.server.listen(app.config.port, () => {
    console.log(
      `Application available on http://localhost:${app.config.port} using ${app.persistence.driver} on ${app.persistence.targetDescription}`,
    );
  });
} catch (error) {
  console.error("Application bootstrap failed.", error);
  await app.close();
  process.exit(1);
}

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, async () => {
    try {
      await app.close();
    } finally {
      process.exit(0);
    }
  });
}
