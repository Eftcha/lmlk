import "server-only";
import type { RowDataPacket } from "mysql2/promise";
import { SavedFiltersMenu } from "@/components/saved-filters-menu";
import type { ListKey } from "@/lib/adv-filter";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/db";

/** The signed-in person's saved filters for this list (table saved_filter), for the menu next to Advanced filter. */
export async function SavedFilters({ list, path }: { list: ListKey; path: string }) {
  const u = await currentUser();
  if (!u) return null;
  const [rows] = await db().query<RowDataPacket[]>(
    "SELECT id, name, query FROM saved_filter WHERE user_id = ? AND list_name = ? ORDER BY name", [u.id, list]);
  const filters = rows.map((r) => ({ id: String(r.id), name: String(r.name), query: String(r.query) }));
  return <SavedFiltersMenu list={list} path={path} filters={filters} />;
}
