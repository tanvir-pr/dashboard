import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/session-actor", () => ({
  getSessionActor: vi.fn(async () => null),
}));

import { GET as getMe } from "@/app/api/me/route";
import { GET as getCalendar } from "@/app/api/calendar/route";
import { GET as getAudit } from "@/app/api/audit/route";
import { GET as getMedia } from "@/app/api/media/[...key]/route";
import { POST as githubWebhook } from "@/app/api/webhooks/github/route";
import { prisma } from "@/lib/db";

describe("API authentication (security test 15)", () => {
  it("15 — unauthenticated /api/me returns 401", async () => {
    const res = await getMe();
    expect(res.status).toBe(401);
  });

  it("15 — unauthenticated calendar returns 401", async () => {
    const res = await getCalendar();
    expect(res.status).toBe(401);
  });

  it("15 — unauthenticated audit returns 401", async () => {
    const res = await getAudit();
    expect(res.status).toBe(401);
  });

  it("15 — media URL without valid signature returns 401", async () => {
    const res = await getMedia(new Request("http://localhost/api/media/renders/x.mp4?exp=1&sig=bad"), {
      params: Promise.resolve({ key: ["renders", "x.mp4"] }),
    });
    expect(res.status).toBe(401);
  });
});

describe("GitHub webhook (security test 13)", () => {
  it("13 — invalid signature returns 401", async () => {
    const prev = process.env.GITHUB_WEBHOOK_SECRET;
    process.env.GITHUB_WEBHOOK_SECRET = "test-secret";
    const res = await githubWebhook(
      new Request("http://localhost/api/webhooks/github", {
        method: "POST",
        body: "{}",
        headers: { "x-hub-signature-256": "sha256=deadbeef", "x-github-delivery": "vitest-delivery-1" },
      }),
    );
    process.env.GITHUB_WEBHOOK_SECRET = prev;
    expect(res.status).toBe(401);
  });

  it("13 — replayed delivery id is deduped", async () => {
    const prev = process.env.GITHUB_WEBHOOK_SECRET;
    const secret = "replay-test-secret";
    process.env.GITHUB_WEBHOOK_SECRET = secret;
    const { createHmac } = await import("crypto");
    const payload = '{"zen":"test"}';
    const sig = "sha256=" + createHmac("sha256", secret).update(payload).digest("hex");
    const delivery = `vitest-replay-${Date.now()}`;
    await prisma.webhookDelivery.deleteMany({ where: { deliveryId: delivery } });

    const mk = () =>
      githubWebhook(
        new Request("http://localhost/api/webhooks/github", {
          method: "POST",
          body: payload,
          headers: { "x-hub-signature-256": sig, "x-github-delivery": delivery },
        }),
      );

    const first = await mk();
    expect(first.status).toBe(200);
    const second = await mk();
    const body = await second.json();
    process.env.GITHUB_WEBHOOK_SECRET = prev;
    expect(second.status).toBe(200);
    expect(body.deduped).toBe(true);
  });
});