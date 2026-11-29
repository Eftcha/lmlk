"use server";

import { randomUUID } from "node:crypto";
import type { ResultSetHeader, RowDataPacket } from "mysql2/promise";
import { refresh } from "next/cache";
import { currentUser, requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { isKind, isStatus } from "@/lib/suggestion-labels";

export type SuggestState = { ok?: boolean; error?: string; values?: Record<string, string> } | null;

/** Posts a suggestion; the author's own +1 is counted with it. Anyone signed in may suggest. */
export async function createSuggestion(_p: SuggestState, form: FormData): Promise<SuggestState> {
  const values = {
    kind: String(form.get("kind") ?? "feature"),
    title: String(form.get("title") ?? "").trim(),
    details: String(form.get("details") ?? "").trim(),
    page: String(form.get("page") ?? ""),
    linkPage: form.get("link_page") === "on" ? "on" : "",
  };
  const user = await currentUser();
  if (!user) return { error: "Your sign-in has expired. Sign in again, then send the suggestion.", values };
  if (!isKind(values.kind)) return { error: "Choose what kind of suggestion this is.", values };
  if (values.title.length < 3) return { error: "Give the suggestion a short title.", values };
  if (values.title.length > 160) return { error: "Keep the title under 160 characters; put the rest in the details.", values };
  if (values.details.length > 5000) return { error: "The details are too long (5,000 characters at most).", values };
  // Only an address inside the app, never a link to somewhere else.
  const page = values.linkPage && /^\/(?!\/)[^\s]{0,499}$/.test(values.page) ? values.page : null;

  const id = randomUUID();
  const conn = await db().getConnection();
  try {
    await conn.beginTransaction();
    await conn.query("INSERT INTO suggestion (id, kind, title, details, page_path, created_by) VALUES (?, ?, ?, ?, ?, ?)",
      [id, values.kind, values.title, values.details || null, page, user.id]);
    await conn.query("INSERT INTO suggestion_vote (suggestion_id, user_id) VALUES (?, ?)", [id, user.id]);
    await conn.commit();
  } catch (e) {
    await conn.rollback();
    throw e;
  } finally {
    conn.release();
  }
  refresh();
  return { ok: true };
}

/** +1, or take the +1 back. */
export async function toggleVote(form: FormData) {
  const user = await currentUser();
  if (!user) return;
  const id = String(form.get("id"));
  const [del] = await db().query<ResultSetHeader>(
    "DELETE FROM suggestion_vote WHERE suggestion_id = ? AND user_id = ?", [id, user.id]);
  if (!del.affectedRows) {
    await db().query("INSERT IGNORE INTO suggestion_vote (suggestion_id, user_id) SELECT id, ? FROM suggestion WHERE id = ?", [user.id, id]);
  }
  refresh();
}

export type ReplyState = { ok?: boolean; error?: string } | null;

/** Admin: set the status and the reply everyone sees. */
export async function answerSuggestion(_p: ReplyState, form: FormData): Promise<ReplyState> {
  let admin;
  try {
    admin = await requireAdmin();
  } catch {
    return { error: "Only admins can answer suggestions." };
  }
  const id = String(form.get("id"));
  const status = String(form.get("status"));
  const reply = String(form.get("reply") ?? "").trim();
  if (!isStatus(status)) return { error: "Choose a status." };
  if (reply.length > 5000) return { error: "The reply is too long (5,000 characters at most)." };
  const [[cur]] = await db().query<RowDataPacket[]>("SELECT reply FROM suggestion WHERE id = ?", [id]);
  if (!cur) return { error: "This suggestion no longer exists." };
  const replyChanged = (cur.reply ?? "") !== reply;
  await db().query(
    `UPDATE suggestion SET status = ?, reply = ?${replyChanged ? ", replied_by = ?, replied_at = CURRENT_TIMESTAMP(3)" : ""} WHERE id = ?`,
    replyChanged ? [status, reply || null, admin.id, id] : [status, reply || null, id]);
  refresh();
  return { ok: true };
}

/** Admin: remove a suggestion completely (e.g. a duplicate or a test). */
export async function deleteSuggestion(form: FormData) {
  await requireAdmin();
  await db().query("DELETE FROM suggestion WHERE id = ?", [String(form.get("id"))]);
  refresh();
}
