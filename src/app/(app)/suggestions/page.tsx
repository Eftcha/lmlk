import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, ListTodo, ThumbsUp } from "lucide-react";
import { Badge, Empty, PageHeader, Skeleton } from "@/components/app-ui";
import { SuggestDialog } from "@/components/suggest-dialog";
import { requireUser } from "@/lib/auth";
import { str, type SP } from "@/lib/params";
import { KIND_LABEL, STATUS_LABEL, isKind, isStatus } from "@/lib/suggestion-labels";
import { listSuggestions, suggestionCounts, VIEWS, type Suggestion, type View } from "@/lib/suggestions";
import { cn } from "@/lib/utils";
import { toggleVote } from "./actions";
import { AnswerForm } from "./answer-form";
import { TodoButton } from "./todo-button";

export const metadata: Metadata = { title: "Suggestions" };

const VIEW_LABEL: Record<View, string> = { open: "Open", done: "Done", not_now: "Not now", mine: "Mine", all: "All" };
const STATUS_TONE = { new: "blue", planned: "amber", done: "green", not_now: "zinc" } as const;

export default function Page({ searchParams }: PageProps<"/suggestions">) {
  return (
    <div className="space-y-5">
      <PageHeader
        title="Suggestions"
        actions={<SuggestDialog variant="button" />}
      >
        Ideas for making Tellbook better. Give a +1 to the ones you want too; the most wanted ones come first.
      </PageHeader>
      <Suspense fallback={<Skeleton />}>
        <List searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function List({ searchParams }: { searchParams: Promise<SP> }) {
  const user = await requireUser();
  const sp = await searchParams;
  const viewParam = str(sp, "view") ?? "open";
  const view: View = (VIEWS as readonly string[]).includes(viewParam) ? (viewParam as View) : "open";
  const order = str(sp, "order") === "new" ? "new" : "votes";
  const [items, counts] = await Promise.all([listSuggestions(user.id, view, order), suggestionCounts(user.id)]);
  const isAdmin = user.role === "admin";
  const q = (o: Record<string, string>) => {
    const p = new URLSearchParams({ view, order, ...o });
    if (p.get("view") === "open") p.delete("view");
    if (p.get("order") === "votes") p.delete("order");
    return p.size ? `/suggestions?${p}` : "/suggestions";
  };

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav className="flex flex-wrap gap-1 rounded-lg bg-muted p-1" aria-label="Which suggestions">
          {VIEWS.map((v) => (
            <Link key={v} href={q({ view: v })} scroll={false}
              className={cn("rounded-md px-3 py-1.5 text-sm font-medium transition-colors pointer-coarse:py-2.5",
                v === view ? "bg-background text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground")}>
              {VIEW_LABEL[v]} <span className="ml-0.5 text-xs tabular-nums text-muted-foreground">{counts[v]}</span>
            </Link>
          ))}
        </nav>
        <div className="flex gap-1 text-sm">
          <span className="py-1.5 text-muted-foreground">Sort:</span>
          {(["votes", "new"] as const).map((o) => (
            <Link key={o} href={q({ order: o })} scroll={false}
              className={cn("rounded-md px-2.5 py-1.5", o === order ? "bg-accent font-medium text-accent-foreground" : "text-muted-foreground hover:text-foreground")}>
              {o === "votes" ? "Most +1s" : "Newest"}
            </Link>
          ))}
        </div>
      </div>

      {items.length ? (
        <ul className="space-y-3">
          {items.map((s) => <Item key={s.id} s={s} isAdmin={isAdmin} />)}
        </ul>
      ) : (
        <Empty>
          {view === "open" ? "No open suggestions yet. Have an idea? Use “Suggest an improvement”." : "Nothing here yet."}
        </Empty>
      )}
    </>
  );
}

const day = (v: string | null) =>
  v ? new Date(v.replace(" ", "T") + "Z").toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "";

function Item({ s, isAdmin }: { s: Suggestion; isAdmin: boolean }) {
  const status = isStatus(s.status) ? s.status : "new";
  return (
    <li id={`s-${s.id}`} className="flex scroll-mt-20 gap-3 rounded-xl border bg-card p-4 shadow-xs target:ring-2 target:ring-primary sm:gap-4">
      <form action={toggleVote} className="shrink-0">
        <input type="hidden" name="id" value={s.id} />
        <button
          className={cn(
            "flex w-14 flex-col items-center gap-0.5 rounded-lg border py-2 text-sm font-semibold tabular-nums transition-colors pointer-coarse:w-16 pointer-coarse:py-3",
            s.mine ? "border-primary bg-primary/10 text-primary" : "text-muted-foreground hover:border-primary/50 hover:text-foreground",
          )}
          aria-pressed={s.mine}
          aria-label={s.mine ? `Take back your +1 (${s.votes})` : `+1 this suggestion (${s.votes})`}
          title={s.mine ? "You gave this a +1. Click to take it back." : "+1: I want this too"}
        >
          <ThumbsUp className={cn("size-4", s.mine && "fill-current")} />
          {s.votes}
        </button>
      </form>
      <div className="min-w-0 flex-1 space-y-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge tone={STATUS_TONE[status]}>{STATUS_LABEL[status]}</Badge>
          <Badge>{isKind(s.kind) ? KIND_LABEL[s.kind] : s.kind}</Badge>
        </div>
        <h3 className="text-base font-semibold leading-snug">{s.title}</h3>
        {s.details && <p className="whitespace-pre-wrap text-sm text-foreground/90">{s.details}</p>}
        <p className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
          <span>{s.author} · {day(s.created_at)}</span>
          {s.page_path && (
            <Link href={s.page_path} className="inline-flex items-center gap-0.5 font-mono underline-offset-2 hover:text-foreground hover:underline">
              {s.page_path.length > 50 ? s.page_path.slice(0, 47) + "…" : s.page_path}<ArrowUpRight className="size-3" />
            </Link>
          )}
        </p>
        {s.reply && (
          <div className="rounded-lg border-l-4 border-primary bg-accent/50 px-3 py-2 text-sm">
            <div className="mb-0.5 text-xs font-medium text-muted-foreground">{s.replier ?? "Admin"} replied{s.replied_at ? ` · ${day(s.replied_at)}` : ""}</div>
            <p className="whitespace-pre-wrap">{s.reply}</p>
          </div>
        )}
        {isAdmin && (
          <div className="flex flex-wrap items-start gap-2">
            <AnswerForm id={s.id} status={status} reply={s.reply ?? ""} title={s.title} />
            {s.github_issue ? (
              <a href={s.github_issue_url ?? undefined} target="_blank" rel="noreferrer"
                className="inline-flex h-8 items-center gap-1 rounded-md px-2 text-sm font-medium text-primary underline-offset-2 hover:underline"
                title="Only admins see this link">
                <ListTodo className="size-4" /> GitHub issue #{s.github_issue}<ArrowUpRight className="size-3" />
              </a>
            ) : (
              <TodoButton id={s.id} title={s.title} />
            )}
          </div>
        )}
      </div>
    </li>
  );
}
