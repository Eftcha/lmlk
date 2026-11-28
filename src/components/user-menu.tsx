import { currentUser } from "@/lib/auth";
import { UserMenuClient } from "@/components/user-menu-client";

/** Who is signed in; full row in the sidebar, avatar only in the top bar. */
export async function UserMenu({ compact = false }: { compact?: boolean }) {
  const u = await currentUser();
  if (!u) return null;
  return <UserMenuClient compact={compact} name={u.name} email={u.email} role={u.role} />;
}
