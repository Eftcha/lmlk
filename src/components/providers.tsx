"use client";

import { ThemeProvider } from "next-themes";
import type { ReactNode } from "react";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";

/** Themes: light, dark, and "contrast" (black on white, for bright sun in the field). */
export function Providers({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider attribute="class" themes={["light", "dark", "contrast"]} defaultTheme="system" enableSystem disableTransitionOnChange>
      <TooltipProvider delayDuration={300}>
        {children}
        {/* Top centre: the bottom of the screen holds the tab bar on tablets. */}
        <Toaster position="top-center" richColors closeButton />
      </TooltipProvider>
    </ThemeProvider>
  );
}
