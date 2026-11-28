import { currentUser } from "@/lib/auth";
import { previewFor } from "@/lib/preview";

// GET /api/preview?path=/loci/12/W1/100 — the record card shown in the side panel.
export async function GET(req: Request) {
  if (!(await currentUser())) return Response.json({ error: "Sign in first" }, { status: 401 });
  const path = new URL(req.url).searchParams.get("path") ?? "";
  if (!path.startsWith("/")) return Response.json({ error: "Bad path" }, { status: 400 });
  const p = await previewFor(path);
  return p ? Response.json(p) : Response.json({ error: "Not found" }, { status: 404 });
}
