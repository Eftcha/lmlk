import Link from "next/link";
import { signOut } from "@/app/auth-actions";
import { currentUser } from "@/lib/auth";

/** Header: who is signed in, the team page for admins, and sign out. */
export async function UserMenu() {
  const u = await currentUser();
  if (!u) return null;
  return (
    <div className="flex items-center gap-3 text-sm">
      {u.role === "admin" && (
        <Link href="/admin/users" className="text-zinc-600 hover:underline dark:text-zinc-300">Team</Link>
      )}
      <span className="hidden text-zinc-500 md:inline" title={u.email}>
        {u.name} · {u.role}
      </span>
      <form action={signOut}>
        <button className="rounded-md border border-zinc-300 px-2.5 py-1 text-zinc-600 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800">
          Sign out
        </button>
      </form>
    </div>
  );
}
