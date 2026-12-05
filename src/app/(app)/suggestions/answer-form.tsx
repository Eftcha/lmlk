"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { MessageSquareReply } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { STATUS_LABEL, STATUSES, type Status } from "@/lib/suggestion-labels";
import { answerSuggestion, deleteSuggestion, type ReplyState } from "./actions";

/** Admin only: status and reply, folded away until "Answer" is pressed. */
export function AnswerForm({ id, status, reply, title }: { id: string; status: Status; reply: string; title: string }) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState<ReplyState, FormData>(answerSuggestion, null);
  const handled = useRef<ReplyState>(null);
  useEffect(() => {
    if (!state?.ok || handled.current === state) return;
    handled.current = state;
    toast.success("Saved");
    setOpen(false); // close after a successful save
  }, [state]);

  if (!open) {
    return (
      <Button variant="outline" size="sm" onClick={() => setOpen(true)}>
        <MessageSquareReply /> {status === "new" && !reply ? "Answer" : "Change answer"}
      </Button>
    );
  }
  return (
    <div className="w-full space-y-3 rounded-lg border border-dashed p-3">
      <form action={action} className="space-y-3">
        <input type="hidden" name="id" value={id} />
        <fieldset className="flex flex-wrap gap-1.5">
          <legend className="sr-only">Status</legend>
          {STATUSES.map((st) => (
            <label key={st} className="cursor-pointer rounded-md border px-2.5 py-1 text-xs font-medium has-checked:border-primary has-checked:bg-primary/10 has-checked:text-primary pointer-coarse:py-2">
              <input type="radio" name="status" value={st} defaultChecked={st === status} className="sr-only" />
              {STATUS_LABEL[st]}
            </label>
          ))}
        </fieldset>
        <Textarea name="reply" defaultValue={reply} rows={3} maxLength={5000} placeholder="Your reply, seen by the whole team (optional)" aria-label="Reply" />
        {state?.error && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{state.error}</p>}
        <div className="flex flex-wrap items-center gap-2">
          <Button type="submit" size="sm" disabled={pending}>{pending ? "Saving…" : "Save"}</Button>
          <Button type="button" variant="ghost" size="sm" onClick={() => setOpen(false)}>Cancel</Button>
        </div>
      </form>
      <form
        action={deleteSuggestion}
        onSubmit={(e) => { if (!confirm(`Delete “${title}” for everyone? This cannot be undone.`)) e.preventDefault(); }}
        className="border-t pt-2"
      >
        <input type="hidden" name="id" value={id} />
        <button className="text-xs text-red-700 underline-offset-2 hover:underline dark:text-red-400">Delete this suggestion (duplicate or test)</button>
      </form>
    </div>
  );
}
