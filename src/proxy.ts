import { NextResponse, type NextRequest } from "next/server";

// Optimistic check on every request (no database here, per the Next.js auth guide):
// no session cookie → sign-in page. The real check happens in src/lib/auth.ts.
const COOKIE = "azk_session";
const PUBLIC = [/^\/login$/, /^\/auth\//, /^\/api\/health$/];

export function proxy(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  if (PUBLIC.some((rx) => rx.test(pathname))) return NextResponse.next();
  const token = req.cookies.get(COOKIE)?.value;
  if (!token) {
    const url = new URL("/login", req.url);
    if (pathname !== "/") url.searchParams.set("next", pathname + search);
    return NextResponse.redirect(url);
  }
  // Keep an active browser signed in: renew the cookie's 30-day lifetime.
  const res = NextResponse.next();
  res.cookies.set(COOKIE, token, {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 30 * 86400,
  });
  return res;
}

export const config = {
  // Not the image upload: the proxy would buffer (and cut off) large request bodies; that route checks sign-in itself.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|api/media/upload).*)"],
};
