import type { NextRequest } from "next/server";

const HOSTED_SUFFIXES = [".apps.grok.bot", ".cursor.app"];

export function isHostedHostname(host: string): boolean {
  const h = host.split(":")[0].toLowerCase();
  return HOSTED_SUFFIXES.some((s) => h.endsWith(s));
}

export function isHostedRequest(req: NextRequest): boolean {
  return isHostedHostname(req.nextUrl.hostname);
}

/** Grok Bot gate attaches one of these; do not verify JWT in Edge middleware (env is build-inlined). */
export function hasCursorIdentityHeader(req: NextRequest | Headers): boolean {
  const get = (name: string) =>
    "get" in req && typeof req.get === "function" ? req.get(name) : null;
  return Boolean(get("x-cursor-identity-v2") || get("x-cursor-identity"));
}