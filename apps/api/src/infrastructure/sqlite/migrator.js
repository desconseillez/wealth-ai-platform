import fs from "node:fs";
import path from "node:path";

import { withTransaction } from "#api/infrastructure/sqlite/database.js";

export function runSqliteMigrations({ database, migrationsDir }) {
  ensureMigrationTable(database);

  const filenames = fs
    .readdirSync(migrationsDir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith(".sql"))
    .map((entry) => entry.name)
    .sort();

  const appliedFilenames = new Set(
    database
      .prepare("SELECT filename FROM schema_migrations ORDER BY filename ASC")
      .all()
      .map((row) => row.filename),
  );

  const appliedNow = [];

  for (const filename of filenames) {
    if (appliedFilenames.has(filename)) {
      continue;
    }

    const fullPath = path.join(migrationsDir, filename);
    const sql = fs.readFileSync(fullPath, "utf8");
    const appliedAt = new Date().toISOString();

    withTransaction(database, () => {
      database.exec(sql);
      database
        .prepare(
          `
            INSERT INTO schema_migrations (filename, applied_at)
            VALUES (?, ?)
          `,
        )
        .run(filename, appliedAt);
    });

    appliedNow.push(filename);
  }

  return getMigrationState(database, appliedNow);
}

export function getMigrationState(database, appliedNow = []) {
  ensureMigrationTable(database);

  const appliedMigrations = database
    .prepare("SELECT COUNT(*) AS count FROM schema_migrations")
    .get().count;

  return {
    appliedMigrations,
    appliedNow,
  };
}

function ensureMigrationTable(database) {
  database.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      filename TEXT PRIMARY KEY,
      applied_at TEXT NOT NULL
    );
  `);
}
