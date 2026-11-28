import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { createRemoteJWKSet, jwtVerify } from "jose";

// Sign in with Google (OpenID Connect, authorization code flow with PKCE).
// Needs GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET from Google Cloud Console → APIs & Services
// → Credentials → OAuth client ID (Web application), with the redirect URI
// <APP_URL>/auth/google/callback registered there.

const AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN_URL = "https://oauth2.googleapis.com/token";
const JWKS = createRemoteJWKSet(new URL("https://www.googleapis.com/oauth2/v3/certs"));
export const FLOW_COOKIE = "azk_oauth";
/** The Google email of a refused sign-in, shown on the sign-in page for 5 minutes. */
export const TRIED_COOKIE = "azk_tried";

export function googleConfigured(): boolean {
  return !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
}

/** Public address of the app. On Railway set APP_URL; otherwise taken from the request. */
export function appUrl(req: Request): string {
  const set = process.env.APP_URL?.trim().replace(/\/+$/, "");
  // "tellbook.up.railway.app" without a scheme: Google refuses that as a redirect address.
  if (set) return /^https?:\/\//i.test(set) ? set : `https://${set}`;
  const h = req.headers;
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? new URL(req.url).protocol.replace(":", "");
  return `${proto}://${host}`;
}

const b64url = (b: Buffer) => b.toString("base64url");

export function startFlow(redirectUri: string) {
  const state = b64url(randomBytes(16));
  const nonce = b64url(randomBytes(16));
  const verifier = b64url(randomBytes(32));
  const challenge = b64url(createHash("sha256").update(verifier).digest());
  const url = new URL(AUTH_URL);
  url.search = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID!,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: "openid email profile",
    state,
    nonce,
    code_challenge: challenge,
    code_challenge_method: "S256",
    prompt: "select_account",
  }).toString();
  return { url: url.toString(), flow: { state, nonce, verifier } };
}

export type GoogleIdentity = { sub: string; email: string; name: string | null };

export async function finishFlow(code: string, redirectUri: string, flow: { nonce: string; verifier: string }): Promise<GoogleIdentity> {
  const res = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: process.env.GOOGLE_CLIENT_ID!,
      client_secret: process.env.GOOGLE_CLIENT_SECRET!,
      redirect_uri: redirectUri,
      grant_type: "authorization_code",
      code_verifier: flow.verifier,
    }),
  });
  if (!res.ok) throw new Error(`Google token exchange failed (${res.status})`);
  const { id_token } = (await res.json()) as { id_token?: string };
  if (!id_token) throw new Error("Google did not return an ID token");
  const { payload } = await jwtVerify(id_token, JWKS, {
    issuer: ["https://accounts.google.com", "accounts.google.com"],
    audience: process.env.GOOGLE_CLIENT_ID!,
  });
  if (payload.nonce !== flow.nonce) throw new Error("Sign-in check failed (nonce)");
  if (!payload.email || payload.email_verified !== true) throw new Error("Google account email is not verified");
  return { sub: String(payload.sub), email: String(payload.email).toLowerCase(), name: (payload.name as string) ?? null };
}
