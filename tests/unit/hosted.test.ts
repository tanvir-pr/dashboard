import { describe, expect, it } from "vitest";
import { isHostedHostname, hasCursorIdentityHeader } from "@/lib/hosted";

describe("hosted helpers", () => {
  it("detects Grok Bot app hostnames", () => {
    expect(isHostedHostname("video-ops-dashboard.apps.grok.bot")).toBe(true);
    expect(isHostedHostname("localhost:3000")).toBe(false);
  });

  it("detects identity headers", () => {
    const h = new Headers({ "x-cursor-identity-v2": "token" });
    expect(hasCursorIdentityHeader(h)).toBe(true);
    expect(hasCursorIdentityHeader(new Headers())).toBe(false);
  });
});