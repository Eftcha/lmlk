import { currentUser } from "@/lib/auth";
import { isUuid } from "@/lib/ids";
import { can, type Entity } from "@/lib/permissions";
import { tagsOf } from "@/lib/photo-tags";
import { mayEditAll } from "@/lib/photos";

const ENTITIES: Entity[] = ["locus", "feature", "basket", "object", "pottery_type", "archaeobotany"];

// GET /api/media/<id>/tags — the records an image is on (image viewer), whether this user may take it off each, and which kinds of record they may tag.
export async function GET(_req: Request, ctx: RouteContext<"/api/media/[id]/tags">) {
  const user = await currentUser();
  if (!user) return Response.json({ error: "Sign in first" }, { status: 401 });
  const { id } = await ctx.params;
  const tags = isUuid(id) ? await tagsOf(id) : null;
  if (!tags) return Response.json({ error: "No such image" }, { status: 404 });
  // editable: may this person take the image off that record (role and area)?
  const links = await Promise.all(tags.links.map(async (l) => ({ ...l, editable: await mayEditAll(user, [{ entity_type: l.entity, entity_id: l.id }]) })));
  return Response.json({ ...tags, links, canEdit: ENTITIES.filter((e) => can(user, "edit", e)) });
}
