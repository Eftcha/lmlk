// Applies db/migrations/*.sql to the database in DATABASE_URL, in file-name order.
// Each file runs once; applied files are recorded in schema_migrations with a checksum,
// and editing a file after it was applied stops the run (write a new file instead).
//
//   npm run db:migrate            apply pending migrations
//   npm run db:migrate -- --list  show what is applied / pending, change nothing
//
// MySQL cannot roll back CREATE/ALTER TABLE, so a migration that fails halfway leaves
// the tables it already created. Fix the file, drop those tables, and run again.
import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import mysql from "mysql2/promise";

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "db", "migrations");
const listOnly = process.argv.includes("--list");

// On a PC the settings are in .env.local; on Railway they are the service's variables (no file, no message).
const envFile = path.join(dir, "..", "..", ".env.local");
if (!process.env.DATABASE_URL && existsSync(envFile)) process.loadEnvFile(envFile);

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL is not set. Copy .env.example to .env.local and fill it in.");
  process.exit(1);
}

const conn = await mysql.createConnection({ uri: url, multipleStatements: true });
try {
  await conn.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
    name       VARCHAR(255) NOT NULL PRIMARY KEY,
    checksum   CHAR(64)     NOT NULL,
    applied_at DATETIME(3)  NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci`);

  const [rows] = await conn.query("SELECT name, checksum FROM schema_migrations");
  const applied = new Map(rows.map((r) => [r.name, r.checksum]));
  const files = (await readdir(dir)).filter((f) => f.endsWith(".sql")).sort();

  let ran = 0;
  for (const file of files) {
    const sql = await readFile(path.join(dir, file), "utf8");
    const sum = createHash("sha256").update(sql).digest("hex");
    if (applied.has(file)) {
      if (applied.get(file) !== sum) {
        throw new Error(`${file} was changed after it was applied. Put the change in a new migration file.`);
      }
      if (listOnly) console.log(`applied  ${file}`);
      continue;
    }
    if (listOnly) {
      console.log(`pending  ${file}`);
      continue;
    }
    process.stdout.write(`applying ${file} ... `);
    await conn.query(sql);
    await conn.query("INSERT INTO schema_migrations (name, checksum) VALUES (?, ?)", [file, sum]);
    console.log("done");
    ran++;
  }
  if (!listOnly) console.log(ran ? `${ran} migration(s) applied.` : "Database is up to date.");
} catch (err) {
  console.error(`\nMigration failed: ${err.message}`);
  process.exitCode = 1;
} finally {
  await conn.end();
}
