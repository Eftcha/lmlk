"use client";

import { removeUser } from "./actions";

/** Takes a person off the team, after asking. */
export function RemoveButton({ id, name }: { id: string; name: string }) {
  return (
    <form action={removeUser} onSubmit={(e) => {
      if (!confirm(`Remove ${name} from the team?\n\nIf they never entered or changed anything, they are deleted. Otherwise they move to the Removed list with access off, so History keeps their name.`)) e.preventDefault();
    }}>
      <input type="hidden" name="id" value={id} />
      <button className="text-xs text-red-700 underline dark:text-red-400 pointer-coarse:py-2">Remove</button>
    </form>
  );
}
