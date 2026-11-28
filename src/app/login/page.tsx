import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { currentUser } from "@/lib/auth";
import { cookies } from "next/headers";
import { Logo } from "@/components/sidebar";
import { googleConfigured, TRIED_COOKIE } from "@/lib/google";
import { str, type SP } from "@/lib/params";

export const metadata: Metadata = { title: "Sign in" };

const ERRORS: Record<string, string> = {
  not_registered: "This Google account is not on the team list. Ask an admin to add your Google email address.",
  inactive: "Your access has been switched off. Ask an admin if this is a mistake.",
  other_account: "Your team entry is linked to a different Google account. Sign in with that account, or ask an admin.",
  cancelled: "Sign-in was cancelled.",
  expired: "The sign-in took too long or was started in another tab. Please try again.",
  google: "Google sign-in failed. Please try again.",
  config: "Google sign-in is not set up on this server yet (GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET).",
};

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-[radial-gradient(ellipse_at_top,var(--accent),transparent_60%)] px-4">
      <div className="w-full max-w-sm rounded-2xl border bg-card p-7 shadow-sm">
        <Logo />
        <h1 className="mt-6 text-xl font-semibold tracking-tight">Sign in</h1>
        <p className="mt-1 text-sm text-muted-foreground">Use the Google account the team has on its list.</p>
        <Suspense fallback={null}>
          <LoginBody searchParams={searchParams} />
        </Suspense>
      </div>
    </div>
  );
}

async function LoginBody({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const user = await currentUser();
  const error = str(sp, "error");
  const tried = error ? (await cookies()).get(TRIED_COOKIE)?.value : undefined;
  const next = str(sp, "next") ?? "/";
  if (user) {
    return (
      <p className="mt-6 text-sm">
        You are signed in as <strong>{user.name}</strong>. <Link href="/" className="underline">Continue</Link>
      </p>
    );
  }
  return (
    <>
      {error && (
        <p role="alert" className="mt-4 rounded-md border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-900 dark:bg-red-950 dark:text-red-200">
          {tried && (error === "not_registered" || error === "inactive") && <>You signed in to Google as <strong>{tried}</strong>. </>}
          {ERRORS[error] ?? "Sign-in failed."}
          {tried && error === "not_registered" && <> If you have another Google account, sign in with that one instead.</>}
        </p>
      )}
      {str(sp, "signed_out") && <p className="mt-4 text-sm text-muted-foreground">You are signed out.</p>}
      <a
        href={`/auth/google/start?next=${encodeURIComponent(next)}`}
        aria-disabled={!googleConfigured()}
        className="mt-6 flex h-11 w-full items-center justify-center gap-3 rounded-lg border border-input bg-background px-4 text-sm font-medium text-foreground shadow-xs transition-colors hover:bg-muted"
      >
        <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
          <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9 3.6l6.7-6.7C35.6 2.4 30.2 0 24 0 14.6 0 6.6 5.4 2.6 13.3l7.8 6C12.3 13.6 17.7 9.5 24 9.5z" />
          <path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.5 5.8c4.4-4 7.1-10 7.1-17.5z" />
          <path fill="#FBBC05" d="M10.4 28.7c-.5-1.4-.8-3-.8-4.7s.3-3.2.8-4.7l-7.8-6C.9 16.6 0 20.2 0 24s.9 7.4 2.6 10.7l7.8-6z" />
          <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.5-5.8c-2.1 1.4-4.8 2.3-8.4 2.3-6.3 0-11.7-4.1-13.6-9.8l-7.8 6C6.6 42.6 14.6 48 24 48z" />
        </svg>
        Sign in with Google
      </a>
    </>
  );
}
