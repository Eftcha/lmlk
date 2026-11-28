import type { RowDataPacket } from "mysql2/promise";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { href } from "@/lib/urls";

// GET /go?q=… — the "Go to" box: opens the record a number or code points to,
// or falls back to a search in the most likely list.
export async function GET(req: Request) {
  const url = new URL(req.url);
  const q = (url.searchParams.get("q") ?? "").trim().replace(/\s+/g, "");
  const to = (path: string) => Response.redirect(new URL(path, url), 303);
  if (!(await currentUser())) return to("/login");
  if (!q) return to("/");
  const pool = db();

  // AZK/12/W1/L100, 12/W1/L100, 12/W1/F600
  const code = q.match(/^(?:AZK\/)?(\d{2}|20\d{2})\/([A-Za-z]\d*)\/([LF])\.?(\d{1,3})$/i);
  if (code) {
    const s = Number(code[1].slice(-2)), a = code[2].toUpperCase(), no = Number(code[4]);
    return to(code[3].toUpperCase() === "L" ? href.locus(s, a, no) : href.feature(s, a, no));
  }
  // object 50083/1
  if (/^\d{5}(\.\d+)?\/\S+$/.test(q)) {
    const [[o]] = await pool.query<RowDataPacket[]>("SELECT object_no FROM find_object WHERE object_no = ? LIMIT 1", [q]);
    if (o) return to(href.object(String(o.object_no)));
  }
  // basket 50083 (optionally B50083 / 78914.1)
  const b = q.match(/^B?\.?(\d{4,6}(?:\.\d+)?)$/i);
  if (b) {
    const [[r]] = await pool.query<RowDataPacket[]>("SELECT basket_no FROM basket WHERE basket_no = ? LIMIT 1", [b[1]]);
    if (r) return to(href.basket(String(r.basket_no)));
  }
  // pottery type code
  const [[t]] = await pool.query<RowDataPacket[]>("SELECT type_code FROM pottery_type WHERE type_code = ?", [q]);
  if (t) return to(href.type(String(t.type_code)));

  return to(`/loci?q=${encodeURIComponent(url.searchParams.get("q") ?? "")}`);
}
