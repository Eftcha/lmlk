// Copies all data from the local database (DATABASE_URL in .env.local) to the Railway database
// (RAILWAY_DATABASE_URL in .env.railway: the MySQL service's MYSQL_PUBLIC_URL).
// Run it once, after the first Railway deploy has created the tables.
//
//   npm run railway:copy-db
//   npm run railway:copy-db -- --force    (target already has data: rows are overwritten, nothing is deleted)
//
// Copied: every table except schema_migrations (each side keeps its own) and user_session
// (sign-ins stay on the PC they were made on). The team list (app_user) is copied, so the same
// people can sign in on Railway. Needs mysqldump.exe and mysql.exe: MYSQL_BIN, default
// ..\.mysql-local\mysql-8.4.9-winx64\bin.
import { spawn } from "node:child_process";
import { mkdtemp, open, rm, stat, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import mysql from "mysql2/promise";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const bin = process.env.MYSQL_BIN ?? path.join(root, "..", ".mysql-local", "mysql-8.4.9-winx64", "bin");
const force = process.argv.includes("--force");
const SKIP = new Set(["schema_migrations", "user_session"]);

const source = process.env.DATABASE_URL;
const target = process.env.RAILWAY_DATABASE_URL;
if (!source) fail("DATABASE_URL (the local database) is not set in .env.local.");
if (!target) fail('RAILWAY_DATABASE_URL is not set. Put the Railway MySQL service\'s MYSQL_PUBLIC_URL in .env.railway (see README, "Deploy on Railway").');
const src = parse(source), tgt = parse(target);
if (src.host === tgt.host && src.port === tgt.port && src.database === tgt.database) fail("Source and target are the same database.");

const a = await mysql.createConnection({ uri: source });
const b = await mysql.createConnection({ uri: target });
let tmp;
try {
  // Same tables on both sides: Railway must have run exactly the migrations this PC has.
  const migs = async (c) => (await c.query("SELECT name FROM schema_migrations ORDER BY name"))[0].map((r) => r.name).join(", ");
  const [ma, mb] = await Promise.all([migs(a), migs(b).catch(() => "(none)")]);
  if (ma !== mb) fail(`The databases are on different versions.\n  this PC: ${ma}\n  Railway: ${mb}\nDeploy the current code to Railway first (it creates the tables), then run this again.`);

  const [[{ n }]] = await b.query("SELECT (SELECT COUNT(*) FROM locus) + (SELECT COUNT(*) FROM basket) + (SELECT COUNT(*) FROM change_log) AS n");
  if (n > 0 && !force) fail(`Railway already has data (${n} loci, baskets and changes). Use --force to overwrite matching rows anyway.`);

  const [tables] = await a.query(
    "SELECT table_name AS t FROM information_schema.tables WHERE table_schema = DATABASE() AND table_type = 'BASE TABLE' ORDER BY table_name");
  const list = tables.map((r) => r.t).filter((t) => !SKIP.has(t));

  tmp = await mkdtemp(path.join(os.tmpdir(), "tellbook-copy-"));
  const dump = path.join(tmp, "data.sql");
  const cnf = async (name, u) => {
    const f = path.join(tmp, name);
    await writeFile(f, `[client]\nhost=${u.host}\nport=${u.port}\nuser=${u.user}\npassword="${u.password.replace(/["\\]/g, "\\$&")}"\n`, { mode: 0o600 });
    return f;
  };
  const srcCnf = await cnf("source.cnf", src), tgtCnf = await cnf("target.cnf", tgt);

  console.log(`Reading ${list.length} tables from ${src.host}:${src.port}/${src.database}…`);
  await run("mysqldump.exe", [`--defaults-extra-file=${srcCnf}`, "--no-create-info", "--skip-triggers", "--replace", "--complete-insert",
    "--single-transaction", "--hex-blob", "--default-character-set=utf8mb4", "--set-gtid-purged=OFF", "--no-tablespaces",
    "--skip-comments", src.database, ...list], { output: dump });
  console.log(`  ${((await stat(dump)).size / 1e6).toFixed(1)} MB`);

  console.log(`Writing to ${tgt.host}:${tgt.port}/${tgt.database}…`);
  await run("mysql.exe", [`--defaults-extra-file=${tgtCnf}`, "--default-character-set=utf8mb4", tgt.database], { input: dump });

  for (const t of ["locus", "feature", "basket", "find_object", "media", "media_link", "app_user"]) {
    const [[x]] = await a.query(`SELECT COUNT(*) AS n FROM \`${t}\``);
    const [[y]] = await b.query(`SELECT COUNT(*) AS n FROM \`${t}\``);
    console.log(`  ${t.padEnd(12)} this PC ${String(x.n).padStart(6)}   Railway ${String(y.n).padStart(6)}${x.n === y.n ? "" : "   <- differs"}`);
  }
  console.log("Done.");
} finally {
  await a.end();
  await b.end();
  if (tmp) await rm(tmp, { recursive: true, force: true });
}

function parse(u) {
  const x = new URL(u);
  return { host: x.hostname, port: x.port || "3306", user: decodeURIComponent(x.username),
    password: decodeURIComponent(x.password), database: decodeURIComponent(x.pathname.slice(1)) };
}
function fail(msg) {
  console.error(msg);
  process.exit(1);
}
// Runs one of the MySQL tools with a file as its input or output.
async function run(exe, args, { input, output } = {}) {
  const fh = await open(input ?? output, input ? "r" : "w");
  try {
    await new Promise((resolve, reject) => {
      const p = spawn(path.join(bin, exe), args, { stdio: input ? [fh.fd, "inherit", "inherit"] : ["ignore", fh.fd, "inherit"] });
      p.on("error", (e) => reject(new Error(`${exe} could not start (${e.message}). Set MYSQL_BIN to the folder that has it.`)));
      p.on("close", (code) => (code ? reject(new Error(`${exe} stopped with code ${code}`)) : resolve()));
    });
  } finally {
    await fh.close();
  }
}
