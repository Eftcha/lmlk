"use client";

import { useState, useTransition } from "react";
import { Trash2 } from "lucide-react";
import { deleteRecord, type DeleteKind } from "@/app/delete-actions";
import { forgetRecent } from "@/components/recent";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

/** "Delete" in a record's header, with "Are you sure?" first. */
export function DeleteButton({ kind, id, name }: { kind: DeleteKind; id: string; name: string }) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (o) setError(null); }}>
      <DialogTrigger asChild>
        <Button variant="outline" className="text-red-700 hover:text-red-800 dark:text-red-400" title={`Delete ${name}`}>
          <Trash2 /> <span className="sr-only sm:not-sr-only">Delete</span>
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Delete {name}?</DialogTitle>
          <DialogDescription>
            Are you sure? The {kind} and everything recorded on it will be removed for everyone. This cannot be undone here
            (the deleted record is kept in the change history).
          </DialogDescription>
        </DialogHeader>
        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)} disabled={pending}>Keep it</Button>
          <Button variant="destructive" disabled={pending} onClick={() => start(async () => {
            // Forgotten first: after a successful delete the page moves on to the list straight away.
            // (If the delete is refused, the record is remembered again the next time it is opened.)
            forgetRecent(location.pathname);
            const r = await deleteRecord(kind, id);
            if (r?.error) setError(r.error);
          })}>
            {pending ? "Deleting…" : `Yes, delete ${name}`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
