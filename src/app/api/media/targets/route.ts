import { currentUser } from "@/lib/auth";
import { AREA_BOUND, can } from "@/lib/permissions";
import { recordAreas } from "@/lib/record-area";
import { tagTargets } from "@/lib/photo-tags";

// GET /api/media/targets?q=L412&season=24&area=W1 — records to tag an image with, as the user types
// (only records this user may edit; the image's own season and area first).
export async function GET(req: Request) {
  const user = await currentUser();
  if (!user) return Response.json({ error: "Sign in first" }, { status: 401 });
  const sp = new URL(req.url).searchParams;
  const season = Number(sp.get("season")) || null, area = sp.get("area")?.slice(0, 8) || null;
  const targets = await tagTargets((sp.get("q") ?? "").slice(0, 40), season, area);
  const mine = targets.filter((t) => can(user, "edit", t.entity));
  if (!user.areas.length) return Response.json({ targets: mine });
  // Area limit (Admin → Team): only records in the person's own areas.
  const areas = new Map<string, string | null>();
  for (const e of new Set(mine.map((t) => t.entity))) {
    for (const [id, a] of await recordAreas(e, mine.filter((t) => t.entity === e).map((t) => t.id))) areas.set(id, a);
  }
  return Response.json({ targets: mine.filter((t) => can(user, "edit", t.entity, AREA_BOUND.includes(t.entity) ? (areas.get(t.id) ?? null) : undefined)) });
}
