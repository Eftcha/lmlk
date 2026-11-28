"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { toast } from "sonner";

const MESSAGES: Record<string, string> = { saved: "Saved", new: "Created — fill in the rest when you're ready" };

/** Shows a short confirmation after a save (?saved=1) or create (?new=1), then cleans the address. */
export function FlashToast() {
  const sp = useSearchParams();
  const router = useRouter();
  const path = usePathname();
  useEffect(() => {
    const key = Object.keys(MESSAGES).find((k) => sp.get(k) === "1");
    if (!key) return;
    toast.success(MESSAGES[key]);
    const rest = new URLSearchParams(sp);
    rest.delete(key);
    router.replace(rest.size ? `${path}?${rest}` : path, { scroll: false });
  }, [sp, router, path]);
  return null;
}
