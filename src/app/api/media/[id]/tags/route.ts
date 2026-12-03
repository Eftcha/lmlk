import { currentUser } from "@/lib/auth";
import { isUuid } from "@/lib/ids";
import { can, type Entity } from "@/lib/permissions";
import { tagsOf } from "@/lib/photo-tags";

const ENTITIES: Entity[] = ["locus", "feature", "basket", "object", "pottery_type", "archaeobotany"];

// GET /api/media/<id>/tags — the records an image is on (image viewer), and which kinds of record this user may tag.
export async function GET(_req: Request, ctx: RouteContext<"/api/media/[id]/tags">) {
  const user = await currentUser();
  if (!user) return Response.json({ error: "Sign in first" }, { status: 401 });
  const { id } = await ctx.params;
  const tags = isUuid(id) ? await tagsOf(id) : null;
  if (!tags) return Response.json({ error: "No such image" }, { status: 404 });
  return Response.json({ ...tags, canEdit: ENTITIES.filter((e) => can(user.role, "edit", e)) });
}
