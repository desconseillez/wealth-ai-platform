import fs from "node:fs";
import path from "node:path";

import { withPostgresTransaction } from "#api/infrastructure/persistence/postgres/helpers.js";

export async function runPostgresMigrations({ pool, migrationsDir }) {
  await ensureMigrationTable(pool);

  const filenames = fs
    .readdirSync(migrationsDir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith(".sql"))
    .map((entry) => entry.name)
    .sort();

  const appliedRows = await pool.query(
    "SELECT filename FROM schema_migrations ORDER BY filename ASC",
  );
  const appliedFilenames = new Set(appliedRows.rows.map((row) => row.filename));
  const appliedNow = [];

  for (const filename of filenames) {
    if (appliedFilenames.has(filename)) {
      continue;
    }

    const fullPath = path.join(migrationsDir, filename);
    const sql = fs.readFileSync(fullPath, "utf8");
    const appliedAt = new Date().toISOString();

    await withPostgresTransaction(pool, async (client) => {
      await client.query(sql);
      await client.query(
        `
          INSERT INTO schema_migrations (filename, applied_at)
          VALUES ($1, $2)
        `,
        [filename, appliedAt],
      );
    });

    appliedNow.push(filename);
  }

  return getPostgresMigrationState(pool, appliedNow);
}

export async function getPostgresMigrationState(pool, appliedNow = []) {
  await ensureMigrationTable(pool);

  const result = await pool.query("SELECT COUNT(*) AS count FROM schema_migrations");

  return {
    appliedMigrations: Number(result.rows[0]?.count ?? 0),
    appliedNow,
  };
}

async function ensureMigrationTable(pool) {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      filename TEXT PRIMARY KEY,
      applied_at TEXT NOT NULL
    );
  `);
}
