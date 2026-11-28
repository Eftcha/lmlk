// Loads an SQL file made by db/import_fm.py (one statement per line) into DATABASE_URL,
// inside one transaction: either everything is loaded or nothing changes.
//
//   npm run db:load                    loads db/out/import.sql
//   npm run db:load -- path/to/file.sql
//
// The file REPLACES all excavation data. To protect work done in the app, it refuses to
// run once the app has recorded any change (change_log not empty) unless --force is given.
import { createReadStream } from "node:fs";
import { createInterface } from "node:readline";
import path from "node:path";
import { fileURLToPath } from "node:url";
import mysql from "mysql2/promise";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const force = args.includes("--force");
const file = args.find((a) => !a.startsWith("--")) ?? path.join(root, "db", "out", "import.sql");

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL is not set. Copy .env.example to .env.local and fill it in.");
  process.exit(1);
}

const conn = await mysql.createConnection({ uri: url, charset: "utf8mb4_0900_ai_ci" });
try {
  const [[{ n }]] = await conn.query("SELECT COUNT(*) AS n FROM change_log");
  if (n > 0 && !force) {
    throw new Error(`the app has already recorded ${n} change(s); loading would overwrite them. Use --force only if that is intended.`);
  }
  console.log(`Loading ${file}`);
  const started = Date.now();
  await conn.beginTransaction();
  let count = 0;
  const lines = createInterface({ input: createReadStream(file, "utf8"), crlfDelay: Infinity });
  for await (const line of lines) {
    if (!line.trim() || line.startsWith("--")) continue;
    await conn.query(line);
    if (++count % 50 === 0) process.stdout.write(".");
  }
  await conn.commit();
  console.log(`\n${count} statements in ${((Date.now() - started) / 1000).toFixed(1)} s`);

  const tables = ["locus", "feature", "basket", "find_object", "strat_relation", "media", "legacy_import_issue"];
  for (const t of tables) {
    const [[r]] = await conn.query(`SELECT COUNT(*) AS n FROM ${t}`);
    console.log(`  ${t.padEnd(22)} ${String(r.n).padStart(7)}`);
  }
} catch (err) {
  await conn.rollback().catch(() => {});
  console.error(`\nLoad failed, nothing was changed: ${err.message}`);
  process.exitCode = 1;
} finally {
  await conn.end();
}
