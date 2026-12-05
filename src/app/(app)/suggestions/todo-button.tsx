"use client";

import { useActionState, useEffect, useRef } from "react";
import { ListTodo } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { sendToGitHub, type IssueState } from "./actions";

/** Admin only: "ToDo" turns the suggestion into a GitHub issue (once). */
export function TodoButton({ id, title }: { id: string; title: string }) {
  const [state, action, pending] = useActionState<IssueState, FormData>(sendToGitHub, null);
  const handled = useRef<IssueState>(null);
  useEffect(() => {
    if (!state || handled.current === state) return;
    handled.current = state;
    if (state.ok) toast.success(`GitHub issue #${state.number} created`);
    else if (state.error) toast.error(state.error);
  }, [state]);

  return (
    <form
      action={action}
      onSubmit={(e) => { if (!confirm(`Create a GitHub issue for “${title}”?`)) e.preventDefault(); }}
    >
      <input type="hidden" name="id" value={id} />
      <Button type="submit" variant="outline" size="sm" disabled={pending} title="Create a GitHub issue for this suggestion">
        <ListTodo /> {pending ? "Sending…" : "ToDo"}
      </Button>
    </form>
  );
}
