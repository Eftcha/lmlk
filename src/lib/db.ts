import "server-only";
import mysql from "mysql2/promise";

// One connection pool per server process. In development, Next.js reloads modules on
// every edit, so the pool is kept on globalThis to avoid opening a new one each time.
const globalForDb = globalThis as unknown as { azekahPool?: mysql.Pool };

export function db(): mysql.Pool {
  if (!globalForDb.azekahPool) {
    const uri = process.env.DATABASE_URL;
    if (!uri) throw new Error("DATABASE_URL is not set");
    globalForDb.azekahPool = mysql.createPool({
      uri,
      connectionLimit: 10,
      // Keep DATETIME values as text (UTC) instead of converting through the server's time zone.
      dateStrings: true,
      timezone: "Z",
      charset: "utf8mb4_0900_ai_ci",
    });
  }
  return globalForDb.azekahPool;
}

export type DbStatus =
  | { ok: true; version: string; tables: number; migrations: string[] }
  | { ok: false; error: string };

export async function dbStatus(): Promise<DbStatus> {
  try {
    const pool = db();
    const [[v]] = await pool.query<mysql.RowDataPacket[]>("SELECT VERSION() AS version");
    const [[t]] = await pool.query<mysql.RowDataPacket[]>(
      "SELECT COUNT(*) AS n FROM information_schema.tables WHERE table_schema = DATABASE()",
    );
    let migrations: string[] = [];
    try {
      const [m] = await pool.query<mysql.RowDataPacket[]>("SELECT name FROM schema_migrations ORDER BY name");
      migrations = m.map((r) => r.name as string);
    } catch {
      // schema_migrations does not exist until the first `npm run db:migrate`.
    }
    return { ok: true, version: String(v.version), tables: Number(t.n), migrations };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}
