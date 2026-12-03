import { currentUser } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { tagTargets } from "@/lib/photo-tags";

// GET /api/media/targets?q=L412&season=24&area=W1 — records to tag an image with, as the user types
// (only kinds of record this user may edit; the image's own season and area first).
export async function GET(req: Request) {
  const user = await currentUser();
  if (!user) return Response.json({ error: "Sign in first" }, { status: 401 });
  const sp = new URL(req.url).searchParams;
  const season = Number(sp.get("season")) || null, area = sp.get("area")?.slice(0, 8) || null;
  const targets = await tagTargets((sp.get("q") ?? "").slice(0, 40), season, area);
  return Response.json({ targets: targets.filter((t) => can(user.role, "edit", t.entity)) });
}
