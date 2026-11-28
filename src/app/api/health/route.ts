import { connection } from "next/server";
import { dbStatus } from "@/lib/db";

// Railway's health check calls this after each deploy. It answers 200 only when
// the database is reachable, so a deploy with a broken DATABASE_URL never goes live.
// Public (no sign-in), so it reports only server facts, never record counts.
export async function GET() {
  await connection(); // always run at request time, never prerendered at build
  const s = await dbStatus();
  const body = s.ok ? { ok: true, mysql: s.version, migrations: s.migrations } : { ok: false, error: s.error };
  return Response.json(body, { status: s.ok ? 200 : 503 });
}
