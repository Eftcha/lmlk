import "server-only";
import type { RowDataPacket } from "mysql2/promise";
import { db } from "@/lib/db";

// Improvement suggestions from the team (migration 0004). Shared labels live in suggestion-labels.ts.

export type Suggestion = {
  id: string; kind: string; title: string; details: string | null; page_path: string | null;
  status: string; reply: string | null; replied_at: string | null; replier: string | null;
  created_at: string; author: string; author_id: string; votes: number; mine: boolean;
  github_issue: number | null; github_issue_url: string | null; // admins only (migration 0007)
};

export const VIEWS = ["open", "done", "not_now", "mine", "all"] as const;
export type View = (typeof VIEWS)[number];

const WHERE: Record<View, string> = {
  open: "s.status IN ('new', 'planned')",
  done: "s.status = 'done'",
  not_now: "s.status = 'not_now'",
  mine: "s.created_by = ?",
  all: "TRUE",
};

export async function listSuggestions(userId: string, view: View, order: "votes" | "new"): Promise<Suggestion[]> {
  const params: unknown[] = [userId];
  if (view === "mine") params.push(userId);
  const [rows] = await db().query<RowDataPacket[]>(
    `SELECT s.id, s.kind, s.title, s.details, s.page_path, s.status, s.reply, s.replied_at, s.created_at,
            s.github_issue, s.github_issue_url, a.display_name author, a.id author_id, r.display_name replier,
            (SELECT COUNT(*) FROM suggestion_vote v WHERE v.suggestion_id = s.id) votes,
            EXISTS (SELECT 1 FROM suggestion_vote v WHERE v.suggestion_id = s.id AND v.user_id = ?) mine
       FROM suggestion s
       JOIN app_user a ON a.id = s.created_by
       LEFT JOIN app_user r ON r.id = s.replied_by
      WHERE ${WHERE[view]}
      ORDER BY ${order === "votes" ? "votes DESC, s.created_at DESC" : "s.created_at DESC"}
      LIMIT 500`, params);
  return rows.map((r) => ({ ...r, votes: Number(r.votes), mine: !!Number(r.mine) }) as Suggestion);
}

/** How many suggestions are in each view (for the tab labels). */
export async function suggestionCounts(userId: string): Promise<Record<View, number>> {
  const [[c]] = await db().query<RowDataPacket[]>(
    `SELECT SUM(status IN ('new', 'planned')) open, SUM(status = 'done') done, SUM(status = 'not_now') not_now,
            SUM(created_by = ?) mine, COUNT(*) \`all\`
       FROM suggestion`, [userId]);
  return { open: Number(c.open ?? 0), done: Number(c.done ?? 0), not_now: Number(c.not_now ?? 0), mine: Number(c.mine ?? 0), all: Number(c.all ?? 0) };
}

/** Suggestions nobody has answered yet: the number next to "Suggestions" for admins. */
export async function newSuggestionCount(): Promise<number> {
  const [[c]] = await db().query<RowDataPacket[]>("SELECT COUNT(*) n FROM suggestion WHERE status = 'new'");
  return Number(c.n);
}
