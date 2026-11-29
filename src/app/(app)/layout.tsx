import { Suspense } from "react";
import { CommandMenu, SearchButton } from "@/components/command-menu";
import { FlashToast } from "@/components/flash-toast";
import { BottomTabs, BottomTabsFallback, SidebarNavFallback } from "@/components/nav-links";
import { SidebarNavWithCounts } from "@/components/nav-server";
import { SuggestDialog } from "@/components/suggest-dialog";
import { PreviewProvider } from "@/components/preview";
import { Logo, Sidebar } from "@/components/sidebar";
import { ThemeToggle } from "@/components/theme-toggle";
import { UserMenu } from "@/components/user-menu";

// The signed-in app: sidebar on desktop; top bar + bottom tabs on tablets and phones.
export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <PreviewProvider>
    <div className="flex min-h-dvh">
      <Sidebar
        nav={<Suspense fallback={<SidebarNavFallback />}><SidebarNavWithCounts /></Suspense>}
        navCollapsed={<Suspense fallback={<SidebarNavFallback collapsed />}><SidebarNavWithCounts collapsed /></Suspense>}
        theme={<ThemeToggle />}
        footer={<Suspense fallback={null}><UserMenu /></Suspense>}
      />
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex items-center gap-2 border-b bg-background/85 px-4 py-2 backdrop-blur lg:hidden">
          <Logo />
          <div className="ml-auto flex items-center gap-1">
            <SearchButton compact />
            <SuggestDialog variant="icon" />
            <ThemeToggle />
            <Suspense fallback={null}><UserMenu compact /></Suspense>
          </div>
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 pb-28 pt-6 sm:px-6 lg:pb-10">{children}</main>
      </div>
      <nav className="fixed inset-x-0 bottom-0 z-20 flex border-t bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
        <Suspense fallback={<BottomTabsFallback />}><BottomTabs /></Suspense>
      </nav>
      <CommandMenu />
      <Suspense fallback={null}><FlashToast /></Suspense>
    </div>
    </PreviewProvider>
  );
}
