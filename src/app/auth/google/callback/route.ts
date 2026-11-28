import type { RowDataPacket } from "mysql2/promise";
import { cookies } from "next/headers";
import { createSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { appUrl, finishFlow, FLOW_COOKIE, TRIED_COOKIE } from "@/lib/google";

// GET /auth/google/callback?code=…&state=… — Google sends the person back here.
// Only people on the team list (app_user, active) get a session.
export async function GET(req: Request) {
  const base = appUrl(req);
  const fail = (error: string) => Response.redirect(`${base}/login?error=${error}`, 303);
  const params = new URL(req.url).searchParams;
  const store = await cookies();
  const raw = store.get(FLOW_COOKIE)?.value;
  store.delete({ name: FLOW_COOKIE, path: "/auth" });
  if (params.get("error")) return fail("cancelled");
  let flow: { state: string; nonce: string; verifier: string; next: string };
  try {
    flow = JSON.parse(raw ?? "");
  } catch {
    return fail("expired");
  }
  if (!params.get("code") || params.get("state") !== flow.state) return fail("expired");

  let identity;
  try {
    identity = await finishFlow(params.get("code")!, `${base}/auth/google/callback`, flow);
  } catch (e) {
    console.error("Google sign-in failed:", e);
    return fail("google");
  }

  const [[user]] = await db().query<RowDataPacket[]>(
    "SELECT id, is_active, google_sub FROM app_user WHERE google_sub = ? OR LOWER(email) = ? ORDER BY google_sub = ? DESC LIMIT 1",
    [identity.sub, identity.email, identity.sub]);
  if (!user || !user.is_active) {
    // Tell the person which Google account they used (kept out of the address bar).
    store.set(TRIED_COOKIE, identity.email, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/login", maxAge: 300 });
    return fail(user ? "inactive" : "not_registered");
  }
  if (user.google_sub && user.google_sub !== identity.sub) return fail("other_account");
  if (!user.google_sub) {
    // First sign-in: link this Google account to the team-list entry.
    await db().query("UPDATE app_user SET google_sub = ? WHERE id = ?", [identity.sub, user.id]);
  }
  await createSession(String(user.id));
  return Response.redirect(`${base}${flow.next}`, 303);
}
