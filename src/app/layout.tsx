import type { Metadata } from "next";
import Link from "next/link";
import { Geist, Geist_Mono } from "next/font/google";
import { Suspense } from "react";
import { NavLinks, NavLinksFallback } from "@/components/nav-links";
import { UserMenu } from "@/components/user-menu";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: { default: "Azekah Database", template: "%s · Azekah" },
  description: "Tel Azekah excavation recording",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col bg-zinc-50 text-zinc-900 dark:bg-black dark:text-zinc-100">
        <header className="sticky top-0 z-10 border-b border-zinc-200 bg-white/90 backdrop-blur dark:border-zinc-800 dark:bg-zinc-950/90">
          <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-2">
            <Link href="/" className="font-semibold tracking-tight">Azekah</Link>
            <Suspense fallback={<NavLinksFallback />}>
              <NavLinks />
            </Suspense>
            <div className="ml-auto flex w-full items-center gap-3 sm:w-auto">
            <form action="/go" className="flex flex-1 sm:flex-none">
              <input
                name="q"
                placeholder="Go to: 12/W1/L100, 50083, 50083/1…"
                className="w-full rounded-md border border-zinc-300 bg-transparent px-2.5 py-1.5 text-sm sm:w-64 dark:border-zinc-700"
              />
            </form>
            <Suspense fallback={null}>
              <UserMenu />
            </Suspense>
            </div>
          </div>
        </header>
        <div className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">{children}</div>
      </body>
    </html>
  );
}
