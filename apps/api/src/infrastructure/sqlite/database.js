import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

export function openDatabase(databaseFile) {
  fs.mkdirSync(path.dirname(databaseFile), { recursive: true });

  const database = new DatabaseSync(databaseFile);
  database.exec("PRAGMA foreign_keys = ON;");
  database.exec("PRAGMA journal_mode = WAL;");

  return database;
}

export function withTransaction(database, callback) {
  database.exec("BEGIN IMMEDIATE;");

  try {
    const result = callback();
    database.exec("COMMIT;");
    return result;
  } catch (error) {
    database.exec("ROLLBACK;");
    throw error;
  }
}
