import { connection } from "next/server";
import { dbStatus } from "@/lib/db";

// Railway's health check calls this after each deploy. It answers 200 only when
// the database is reachable, so a deploy with a broken DATABASE_URL never goes live.
export async function GET() {
  await connection(); // always run at request time, never prerendered at build
  const status = await dbStatus();
  return Response.json(status, { status: status.ok ? 200 : 503 });
}
