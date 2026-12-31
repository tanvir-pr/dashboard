import createMiddleware from "next-intl/middleware";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";
import { routing } from "./i18n/routing";
import { getIdentity } from "../cursor/identity";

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
  if (isProtected) {
    const token = await getToken({ req, secret: process.env.AUTH_SECRET });
    if (!token) {
      const identity = await getIdentity(req);
      const hasCursorPerson =
        Boolean(process.env.CURSOR_APP_ID) &&
        identity.verified &&
        identity.kind === "person" &&
        Boolean(identity.email);
      if (!hasCursorPerson) {
        const login = new URL(`/${locale}/login`, req.url);
        login.searchParams.set("callbackUrl", path);
        return NextResponse.redirect(login);
      }
    }
  }

  if (sub.startsWith("/login") && process.env.CURSOR_APP_ID) {
    const identity = await getIdentity(req);
    if (identity.verified && identity.kind === "person" && identity.email) {
      return NextResponse.redirect(new URL(`/${locale}/overview`, req.url));
    }
  }
  return res;
}

export const config = {
  matcher: ["/((?!_next|.*\\..*).*)"],
};