import { describe, expect, it } from "vitest";
import { productionIdentityDenialReason } from "@/lib/cursor-identity-guard";

describe("preview identity guard", () => {
  it("blocks preview stage on production app host", () => {
    const reason = productionIdentityDenialReason("video-ops-dashboard.apps.grok.bot", {
      verified: true,
      kind: "person",
      stage: "preview",
    } as never);
    expect(reason).toBe("preview_not_allowed");
  });

  it("allows production stage", () => {
    const reason = productionIdentityDenialReason("video-ops-dashboard.apps.grok.bot", {
      verified: true,
      kind: "person",
      stage: "production",
    } as never);
    expect(reason).toBeNull();
  });
});