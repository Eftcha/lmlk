"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef, useState } from "react";
import { Lightbulb } from "lucide-react";
import { toast } from "sonner";
import { createSuggestion, type SuggestState } from "@/app/(app)/suggestions/actions";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { KIND_LABEL, KINDS } from "@/lib/suggestion-labels";
import { cn } from "@/lib/utils";

/**
 * "Suggest an improvement": a short form that opens over any page and remembers which page
 * the person was on, so "this list should…" arrives with the list it means.
 */
export function SuggestDialog({ variant = "sidebar", collapsed = false }: { variant?: "sidebar" | "icon" | "button"; collapsed?: boolean }) {
  const [open, setOpen] = useState(false);
  const [page, setPage] = useState("");
  const [round, setRound] = useState(0); // a fresh, empty form after each sent suggestion

  const onOpenChange = (next: boolean) => {
    if (next) setPage(window.location.pathname + window.location.search);
    setOpen(next);
  };

  const trigger =
    variant === "button" ? (
      <Button><Lightbulb /> Suggest an improvement</Button>
    ) : variant === "icon" ? (
      <Button variant="ghost" size="icon" aria-label="Suggest an improvement" title="Suggest an improvement"><Lightbulb /></Button>
    ) : (
      <button
        className={cn(
          "flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-sm font-medium text-sidebar-foreground/80 transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
          collapsed && "justify-center px-0",
        )}
        title={collapsed ? "Suggest an improvement" : undefined}
        aria-label={collapsed ? "Suggest an improvement" : undefined}
      >
        <Lightbulb className="size-4 shrink-0" />
        {!collapsed && <span>Suggest an improvement</span>}
      </button>
    );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>{trigger}</DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Suggest an improvement</DialogTitle>
          <DialogDescription>
            Ideas, problems, small annoyances: everything helps. The whole team sees suggestions on the{" "}
            <Link href="/suggestions" className="underline underline-offset-2" onClick={() => setOpen(false)}>Suggestions</Link> page.
          </DialogDescription>
        </DialogHeader>
        <SuggestForm key={round} page={page} onSent={() => { setOpen(false); setRound((r) => r + 1); }} />
      </DialogContent>
    </Dialog>
  );
}

function SuggestForm({ page, onSent }: { page: string; onSent: () => void }) {
  const [state, action, pending] = useActionState<SuggestState, FormData>(createSuggestion, null);
  const handled = useRef<SuggestState>(null);
  useEffect(() => {
    if (!state?.ok || handled.current === state) return; // once per sent suggestion
    handled.current = state;
    toast.success("Thank you! Your suggestion is on the Suggestions page.");
    onSent();
  }, [state, onSent]);

  const v = state?.values ?? {};
  const kind = v.kind ?? "feature";
  const onSuggestions = page.startsWith("/suggestions");
  return (
    <form action={action} className="grid gap-4">
      <fieldset className="grid gap-1.5">
        <legend className="mb-1.5 text-xs font-medium text-muted-foreground">What kind of suggestion?</legend>
        <div className="grid grid-cols-3 gap-1.5">
          {KINDS.map((k) => (
            <label key={k} className="flex cursor-pointer items-center justify-center rounded-lg border px-2 py-2 text-center text-xs font-medium transition-colors has-checked:border-primary has-checked:bg-primary/10 has-checked:text-primary pointer-coarse:py-3">
              <input type="radio" name="kind" value={k} defaultChecked={kind === k} className="sr-only" />
              {KIND_LABEL[k]}
            </label>
          ))}
        </div>
      </fieldset>
      <label className="grid gap-1.5 text-xs font-medium text-muted-foreground">
        Short title
        <Input name="title" required minLength={3} maxLength={160} defaultValue={v.title} placeholder="e.g. Show the basket's date in the locus list" autoFocus />
      </label>
      <label className="grid gap-1.5 text-xs font-medium text-muted-foreground">
        <span>Details <span className="font-normal">(optional)</span></span>
        <Textarea name="details" maxLength={5000} defaultValue={v.details} rows={4} className="min-h-24" placeholder="What would you like, and how would it help your work?" />
      </label>
      {page && !onSuggestions && (
        <label className="flex items-start gap-2 text-xs text-muted-foreground">
          <input type="checkbox" name="link_page" defaultChecked={state ? v.linkPage === "on" : page !== "/"} className="mt-0.5" />
          <span>Link the page I&apos;m on: <span className="font-mono text-foreground">{page.length > 60 ? page.slice(0, 57) + "…" : page}</span></span>
        </label>
      )}
      <input type="hidden" name="page" value={page} />
      {state?.error && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{state.error}</p>}
      <div className="flex justify-end gap-2">
        <Button type="submit" disabled={pending}>{pending ? "Sending…" : "Send suggestion"}</Button>
      </div>
    </form>
  );
}
