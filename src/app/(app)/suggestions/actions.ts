"use server";

import { randomUUID } from "node:crypto";
import type { ResultSetHeader, RowDataPacket } from "mysql2/promise";
import { refresh } from "next/cache";
import { currentUser, requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { createIssue, noMentions } from "@/lib/github";
import { isKind, isStatus, KIND_LABEL, STATUS_LABEL } from "@/lib/suggestion-labels";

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

export type IssueState = { ok?: boolean; error?: string; number?: number } | null;

/**
 * Admin, "ToDo": opens a GitHub issue with everything about the suggestion and remembers it. The row is claimed
 * first (github_issue_by / _at), so a double click or two admins at once still make one issue; a claim left
 * behind by a request that died is ignored after two minutes.
 */
export async function sendToGitHub(_p: IssueState, form: FormData): Promise<IssueState> {
  let admin;
  try {
    admin = await requireAdmin();
  } catch {
    return { error: "Only admins can send suggestions to GitHub." };
  }
  const id = String(form.get("id"));
  const [claim] = await db().query<ResultSetHeader>(
    `UPDATE suggestion SET github_issue_by = ?, github_issue_at = CURRENT_TIMESTAMP(3)
      WHERE id = ? AND github_issue IS NULL
        AND (github_issue_at IS NULL OR github_issue_at < CURRENT_TIMESTAMP(3) - INTERVAL 2 MINUTE)`, [admin.id, id]);
  if (!claim.affectedRows) {
    const [[row]] = await db().query<RowDataPacket[]>("SELECT github_issue FROM suggestion WHERE id = ?", [id]);
    refresh();
    if (!row) return { error: "This suggestion no longer exists." };
    return { error: row.github_issue ? `This suggestion is already GitHub issue #${row.github_issue}.` : "It is being sent to GitHub right now." };
  }

  try {
    const [[s]] = await db().query<RowDataPacket[]>(
      `SELECT s.kind, s.title, s.details, s.page_path, s.status, s.reply, s.created_at,
              a.display_name author, r.display_name replier,
              (SELECT COUNT(*) FROM suggestion_vote v WHERE v.suggestion_id = s.id) votes
         FROM suggestion s
         JOIN app_user a ON a.id = s.created_by
         LEFT JOIN app_user r ON r.id = s.replied_by
        WHERE s.id = ?`, [id]);
    const app = (process.env.APP_URL ?? "").replace(/\/+$/, "");
    const link = (path: string) => (app ? `${app}${path}` : path);
    const kind = isKind(s.kind) ? KIND_LABEL[s.kind] : s.kind;
    const status = isStatus(s.status) ? STATUS_LABEL[s.status] : s.status;
    const date = new Date(String(s.created_at).replace(" ", "T") + "Z")
      .toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
    const body = [
      `**Kind:** ${kind}`,
      `**Suggested by:** ${noMentions(s.author)} · ${date}`,
      `**+1s:** ${Number(s.votes)}`,
      `**Status in Tellbook:** ${status}`,
      s.page_path ? `**Page:** [${s.page_path}](${link(s.page_path)})` : null,
      "",
      "### Details",
      s.details ? noMentions(s.details) : "_None given._",
      s.reply ? `\n### Reply from ${noMentions(s.replier ?? "admin")}\n${noMentions(s.reply)}` : null,
      "",
      "---",
      `[Open in Tellbook](${link(`/suggestions?view=all#s-${id}`)}) · sent by ${noMentions(admin.name)}`,
    ].filter((l) => l !== null).join("\n");

    const issue = await createIssue(noMentions(s.title), body);
    await db().query("UPDATE suggestion SET github_issue = ?, github_issue_url = ? WHERE id = ?", [issue.number, issue.url, id]);
    refresh();
    return { ok: true, number: issue.number };
  } catch (e) {
    // Nothing was created: let the button be pressed again.
    await db().query("UPDATE suggestion SET github_issue_by = NULL, github_issue_at = NULL WHERE id = ? AND github_issue IS NULL", [id]);
    return { error: e instanceof Error ? e.message : "Something went wrong. Try again." };
  }
}

/** Admin: remove a suggestion completely (e.g. a duplicate or a test). */
export async function deleteSuggestion(form: FormData) {
  await requireAdmin();
  await db().query("DELETE FROM suggestion WHERE id = ?", [String(form.get("id"))]);
  refresh();
}
