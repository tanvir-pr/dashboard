import createMiddleware from "next-intl/middleware";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";
import { routing } from "./i18n/routing";
import { hasCursorIdentityHeader, isHostedRequest } from "./lib/hosted";

const intl = createMiddleware(routing);

const protectedPrefixes = [
  "/overview",
  "/calendar",
  "/ideas",
  "/production",
  "/review",
  "/publishing",
  "/posts",
  "/posted",
  "/analytics",
  "/assets",
  "/sounds",
  "/pages",
  "/connections",
  "/team",
  "/audit",
  "/settings",
  "/videos",
];

export async function middleware(req: NextRequest) {
  if (req.nextUrl.pathname.startsWith("/api")) {
    return NextResponse.next();
  }
  const res = intl(req);
  const path = req.nextUrl.pathname;
  const locale = routing.locales.find((l) => path.startsWith(`/${l}/`)) ?? routing.defaultLocale;
  const sub = path.replace(`/${locale}`, "") || "/";
  const isProtected = protectedPrefixes.some((p) => sub.startsWith(p));
  const hosted = isHostedRequest(req);

  if (isProtected) {
    let token = null;
    try {
      token = await getToken({ req, secret: process.env.AUTH_SECRET });
    } catch {
      token = null;
    }
    if (!token) {
      if (hosted) {
        if (!hasCursorIdentityHeader(req)) {
          const deny = new URL(`/${locale}/access-required`, req.url);
          deny.searchParams.set("reason", "missing_header");
          return NextResponse.redirect(deny);
        }
      } else {
        const login = new URL(`/${locale}/login`, req.url);
        login.searchParams.set("callbackUrl", path);
        return NextResponse.redirect(login);
      }
    }
  }

  if (sub.startsWith("/login") && hosted) {
    if (hasCursorIdentityHeader(req)) {
      return NextResponse.redirect(new URL(`/${locale}/overview`, req.url));
    }
    return NextResponse.redirect(new URL(`/${locale}/access-required?reason=missing_header`, req.url));
  }

  return res;
}

export const config = {
  matcher: ["/((?!_next|.*\\..*).*)"],
};