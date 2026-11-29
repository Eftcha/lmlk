import { currentUser } from "@/lib/auth";
import { columnValues, type ListName } from "@/lib/data";
import { listParams } from "@/lib/list-context";

const LISTS: ListName[] = ["loci", "features", "baskets", "objects", "types", "botany"];

// GET /api/column-values?list=loci&col=period&qs=season%3D14… — the values of one column across the list
// as it is filtered now (except by that column), with counts: the checklist in the column's header menu.
export async function GET(req: Request) {
  if (!(await currentUser())) return Response.json({ error: "Sign in first" }, { status: 401 });
  const sp = new URL(req.url).searchParams;
  const list = sp.get("list") as ListName;
  if (!LISTS.includes(list)) return Response.json({ values: [] });
  const params = listParams(list, Object.fromEntries(new URLSearchParams(sp.get("qs") ?? "")));
  const values = await columnValues(list, sp.get("col") ?? "", params);
  return Response.json({ values: values ?? [] });
}
