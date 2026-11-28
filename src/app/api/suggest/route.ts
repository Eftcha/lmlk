import { currentUser } from "@/lib/auth";
import { suggestions } from "@/lib/data";
import { ENTITIES, type EntityKey } from "@/lib/entities";

// GET /api/suggest?entity=locus&col=phase — values already used in that field (the
// stand-in for FileMaker value lists), loaded when an inline editor opens.
export async function GET(req: Request) {
  if (!(await currentUser())) return Response.json({ error: "Sign in first" }, { status: 401 });
  const sp = new URL(req.url).searchParams;
  const def = ENTITIES[sp.get("entity") as EntityKey];
  const fd = def?.fields.find((f) => f.col === sp.get("col") && f.suggest);
  if (!def || !fd) return Response.json({ values: [] });
  const s = await suggestions(def.table, [fd.col]);
  return Response.json({ values: s[fd.col] ?? [] });
}
