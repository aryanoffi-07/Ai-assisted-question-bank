import { NextResponse } from "next/server";
import { canAccessPath } from "@/lib/rbac";

const SESSION_COOKIE_NAME = "qbank_session";
const SECRET =
  process.env.AUTH_SECRET || "lpu-int257-qbank-institutional-secret-2026";

const PROTECTED_PREFIXES = [
  "/dashboard",
  "/question-bank",
  "/blueprints",
  "/papers",
  "/moderation",
  "/assessments",
  "/results",
  "/item-analysis",
  "/users-courses",
  "/profile",
];

function fromBase64Url(input) {
  const pad = input.length % 4 === 0 ? "" : "=".repeat(4 - (input.length % 4));
  const base64 = input.replace(/-/g, "+").replace(/_/g, "/") + pad;
  const bin = atob(base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

async function verifyTokenEdge(token) {
  if (!token || !token.includes(".")) return null;
  const [encoded, sig] = token.split(".");
  try {
    const key = await crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(SECRET),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["verify"]
    );
    const pad = sig.length % 4 === 0 ? "" : "=".repeat(4 - (sig.length % 4));
    const sigBase64 = sig.replace(/-/g, "+").replace(/_/g, "/") + pad;
    const sigBin = atob(sigBase64);
    const sigBytes = new Uint8Array(sigBin.length);
    for (let i = 0; i < sigBin.length; i++) {
      sigBytes[i] = sigBin.charCodeAt(i);
    }
    const valid = await crypto.subtle.verify(
      "HMAC",
      key,
      sigBytes,
      new TextEncoder().encode(encoded)
    );
    if (!valid) return null;
    const payload = JSON.parse(fromBase64Url(encoded));
    if (!payload.exp || payload.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

export async function proxy(request) {
  const { pathname } = request.nextUrl;
  const locale = request.cookies.get("qbank_locale")?.value || "en";

  const isProtectedPage = PROTECTED_PREFIXES.some(
    (p) => pathname === p || pathname.startsWith(`${p}/`)
  );
  const isProtectedApi =
    pathname.startsWith("/api/") &&
    !pathname.startsWith("/api/auth/") &&
    pathname !== "/api/health";

  if (!isProtectedPage && !isProtectedApi) {
    const res = NextResponse.next();
    res.headers.set("x-qbank-locale", locale);
    return res;
  }

  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const user = await verifyTokenEdge(token);

  if (!user) {
    if (isProtectedApi) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }

  if (isProtectedPage && !canAccessPath(user.role, pathname)) {
    const fallback = new URL("/dashboard", request.url);
    fallback.searchParams.set("denied", "1");
    return NextResponse.redirect(fallback);
  }

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-qbank-user-id", user.id);
  requestHeaders.set("x-qbank-user-role", user.role);
  requestHeaders.set("x-qbank-locale", locale);

  const response = NextResponse.next({
    request: { headers: requestHeaders },
  });
  response.headers.set("x-qbank-locale", locale);
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|images/).*)"],
};
