import { currentUser } from "@/lib/auth";
import { isUuid } from "@/lib/ids";
import { can, type Entity } from "@/lib/permissions";
import { addPhoto, MAX_UPLOAD_MB, PHOTO_KINDS, type PhotoKind } from "@/lib/photos";

const ENTITIES: Entity[] = ["locus", "feature", "basket", "object", "pottery_type", "archaeobotany"];

// POST /api/media/upload — one image for one record (form fields: entity, id, kind, caption, file).
// The page sends the files of a batch one by one, so a slow connection shows progress and one bad file
// does not stop the others. This route is left out of the proxy (src/proxy.ts), which would cut request
// bodies off at 10 MB, so it checks the sign-in and the role itself.
export async function POST(req: Request) {
  const user = await currentUser();
  if (!user) return Response.json({ ok: false, error: "You are not signed in. Sign in again and retry." }, { status: 401 });
  if (Number(req.headers.get("content-length") ?? 0) > (MAX_UPLOAD_MB + 1) * 1024 * 1024) {
    return Response.json({ ok: false, error: `The file is larger than ${MAX_UPLOAD_MB} MB.` }, { status: 413 });
  }
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return Response.json({ ok: false, error: "The upload was interrupted. Try again." }, { status: 400 });
  }
  const entity = String(form.get("entity") ?? "") as Entity, id = String(form.get("id") ?? "");
  const kind = String(form.get("kind") ?? "photo") as PhotoKind, caption = String(form.get("caption") ?? "").trim().slice(0, 2000);
  const file = form.get("file");
  if (!ENTITIES.includes(entity) || !isUuid(id) || !PHOTO_KINDS.includes(kind) || !(file instanceof File)) {
    return Response.json({ ok: false, error: "Incomplete upload." }, { status: 400 });
  }
  if (!can(user.role, "edit", entity)) {
    return Response.json({ ok: false, error: `Your role (${user.role}) cannot add images to this kind of record.` }, { status: 403 });
  }
  const result = await addPhoto(user, entity, id, { name: file.name, bytes: Buffer.from(await file.arrayBuffer()) }, kind, caption);
  return Response.json(result, { status: result.ok ? 200 : 422 });
}
