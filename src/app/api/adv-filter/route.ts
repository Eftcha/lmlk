import { currentUser } from "@/lib/auth";
import { advCount, advValues, type ListName } from "@/lib/data";
import { listParams } from "@/lib/list-context";

const LISTS: ListName[] = ["loci", "features", "baskets", "objects", "types", "botany"];

// The advanced filter window (src/components/advanced-filter.tsx), with the list's other settings in qs:
//   GET /api/adv-filter?list=baskets&qs=season%3D14…&spec=[…]   → { count }   records that would match
//   GET /api/adv-filter?list=baskets&qs=…&field=area             → { values }  checklist of a field, with counts
//   GET /api/adv-filter?list=baskets&qs=…&field=area&spec=[…]&at=0.1
//        → { values }  the same, only among the records that the filter's other conditions leave possible
//                      (at = request.condition being edited; see advContextWhere in src/lib/adv-sql.ts)
export async function GET(req: Request) {
  if (!(await currentUser())) return Response.json({ error: "Sign in first" }, { status: 401 });
  const sp = new URL(req.url).searchParams;
  const list = sp.get("list") as ListName;
  if (!LISTS.includes(list)) return Response.json({ error: "Unknown list" }, { status: 400 });
  const params = listParams(list, Object.fromEntries(new URLSearchParams(sp.get("qs") ?? "")));
  const field = sp.get("field"), spec = sp.get("spec"), at = sp.get("at");
  if (field) return Response.json({ values: (await advValues(list, field, params, spec && at ? { spec, at } : undefined)) ?? [] });
  return Response.json({ count: await advCount(list, params, spec ?? "") });
}
