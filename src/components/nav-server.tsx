import { SidebarNav, type NavBadges } from "@/components/nav-links";
import { currentUser } from "@/lib/auth";
import { newSuggestionCount } from "@/lib/suggestions";

/** The sidebar menu with its counts: admins see how many suggestions are waiting for an answer. */
export async function SidebarNavWithCounts({ collapsed = false }: { collapsed?: boolean }) {
  const user = await currentUser();
  const badges: NavBadges = user?.role === "admin" ? { "/suggestions": await newSuggestionCount() } : {};
  return <SidebarNav collapsed={collapsed} badges={badges} />;
}
