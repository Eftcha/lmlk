import { currentUser } from "@/lib/auth";
import type { ListName } from "@/lib/data";
import { exportList } from "@/lib/export";
import { listParams } from "@/lib/list-context";

const LISTS: ListName[] = ["loci", "features", "baskets", "objects", "types", "botany"];

// GET /api/export/baskets?season=14&f.content=Pottery… — the list as it is filtered and sorted now, as an Excel file.
// Takes the same address settings as the list page itself.
export async function GET(req: Request, ctx: RouteContext<"/api/export/[list]">) {
  if (!(await currentUser())) return Response.json({ error: "Sign in first" }, { status: 401 });
  const { list } = await ctx.params;
  if (!LISTS.includes(list as ListName)) return Response.json({ error: "Unknown list" }, { status: 404 });
  const name = list as ListName;
  const params = listParams(name, Object.fromEntries(new URL(req.url).searchParams));
  const { data, rows, total } = await exportList(name, { ...params, page: undefined });
  const day = new Date().toISOString().slice(0, 10);
  return new Response(data, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="tellbook-${name}-${day}.xlsx"`,
      "Cache-Control": "private, no-store",
      "X-Rows": String(rows),
      "X-Total": String(total),
    },
  });
}
