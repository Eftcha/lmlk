import type { RowDataPacket } from "mysql2/promise";
import { createSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { appUrl } from "@/lib/google";

// GET /auth/dev?email=… — sign in as a team member WITHOUT Google, for testing on a
// developer's PC only. It does not exist in production builds, and in development it
// also needs ALLOW_DEV_LOGIN=true in .env.local.
export async function GET(req: Request) {
  if (process.env.NODE_ENV === "production" || process.env.ALLOW_DEV_LOGIN !== "true") {
    return new Response("Not found", { status: 404 });
  }
  const email = (new URL(req.url).searchParams.get("email") ?? "").toLowerCase();
  const [[user]] = await db().query<RowDataPacket[]>("SELECT id FROM app_user WHERE LOWER(email) = ? AND is_active", [email]);
  if (!user) return new Response("No active team member with that email", { status: 404 });
  await createSession(String(user.id));
  return Response.redirect(`${appUrl(req)}/`, 303);
}
