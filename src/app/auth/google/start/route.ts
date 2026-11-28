import { cookies } from "next/headers";
import { appUrl, FLOW_COOKIE, googleConfigured, startFlow } from "@/lib/google";

// GET /auth/google/start?next=/loci → Google's account chooser.
export async function GET(req: Request) {
  const base = appUrl(req);
  if (!googleConfigured()) return Response.redirect(`${base}/login?error=config`, 303);
  const next = new URL(req.url).searchParams.get("next") ?? "/";
  const { url, flow } = startFlow(`${base}/auth/google/callback`);
  (await cookies()).set(FLOW_COOKIE, JSON.stringify({ ...flow, next: next.startsWith("/") && !next.startsWith("//") ? next : "/" }), {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/auth", maxAge: 600,
  });
  return Response.redirect(url, 303);
}
