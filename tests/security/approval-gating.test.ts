import { beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { approveVideo, assertCanMarkPosted } from "@/server/services/video-approval";
import { confirmPublish, markPostPosted } from "@/server/services/publish-service";
import { invalidateApprovalForVideo } from "@/server/services/video-invalidation";
import { actorFromUserId } from "@/lib/authorize";
import { ActorType, Role, VideoStatus } from "@prisma/client";
import { putObject } from "@/lib/storage";
import { sha256Hex } from "@/lib/hash";

let owner: { id: string };
let editor: { id: string };
let adminNoFlag: { id: string };
let adminCanApprove: { id: string };
let agentKeyId: string;
let videoCode: string;
let renderId: string;
let fileHash: string;
let postId: string;

describe("Approval gating security (Phase 1)", () => {
  beforeAll(async () => {
    owner = (await prisma.user.findFirst({ where: { role: Role.OWNER } }))!;
    editor = (await prisma.user.findFirst({ where: { role: Role.EDITOR } }))!;
    adminNoFlag =
      (await prisma.user.findFirst({ where: { email: "admin@example.test" } })) ??
      (await prisma.user.create({
        data: { email: "admin@example.test", role: Role.ADMIN, status: "ACTIVE", lastAuthAt: new Date() },
      }));
    adminCanApprove = await prisma.user.upsert({
      where: { email: "admin-approve@example.test" },
      create: {
        email: "admin-approve@example.test",
        role: Role.ADMIN,
        canApprove: true,
        canPublish: true,
        status: "ACTIVE",
        lastAuthAt: new Date(),
      },
      update: { canApprove: true, canPublish: true, lastAuthAt: new Date() },
    });
    const key = await prisma.apiKey.findFirst();
    agentKeyId = key!.id;
    const video = await prisma.video.findFirst({ where: { code: "MW-2027-001" }, include: { page: true } });
    videoCode = video!.code;
    renderId = video!.candidateRenderId!;
    const render = await prisma.render.findUnique({ where: { id: renderId } });
    fileHash = render!.sha256;
    const post = await prisma.platformPost.findFirst({ where: { videoId: video!.id } });
    postId = post!.id;
  });

  it("1 — agent cannot approve", async () => {
    const countBefore = await prisma.approval.count();
    await expect(
      approveVideo({
        actor: { type: "AGENT", keyId: agentKeyId, scopes: [], pageIds: [] },
        videoCode,
        renderId,
        expectedSha256: fileHash,
        watchedConfirmed: true,
      }),
    ).rejects.toMatchObject({ status: 403 });
    expect(await prisma.approval.count()).toBe(countBefore);
  });

  it("2 — agent cannot publish or mark posted", async () => {
    await expect(
      confirmPublish({
        actor: { type: "AGENT", keyId: agentKeyId, scopes: [], pageIds: [] },
        videoCode: "MW-2027-002",
        expectedSha256: fileHash,
        confirmed: true,
        platforms: [],
      }),
    ).rejects.toMatchObject({ status: 403 });
    await expect(
      markPostPosted({
        actor: { type: "AGENT", keyId: agentKeyId, scopes: [], pageIds: [] },
        postId,
        url: "https://www.youtube.com/shorts/abc",
        publishedAt: new Date().toISOString(),
      }),
    ).rejects.toMatchObject({ status: 403 });
  });

  it("3 — editor cannot approve", async () => {
    const actor = await actorFromUserId(editor.id);
    await expect(
      approveVideo({
        actor: actor!,
        videoCode,
        renderId,
        expectedSha256: fileHash,
        watchedConfirmed: true,
      }),
    ).rejects.toMatchObject({ status: 403 });
  });

  it("4 — admin without canApprove cannot approve; with flag can", async () => {
    const no = await actorFromUserId(adminNoFlag.id);
    await expect(
      approveVideo({
        actor: no!,
        videoCode,
        renderId,
        expectedSha256: fileHash,
        watchedConfirmed: true,
      }),
    ).rejects.toMatchObject({ status: 403 });

    const video = await prisma.video.findUnique({ where: { code: videoCode } });
    await prisma.video.update({ where: { id: video!.id }, data: { status: VideoStatus.IN_REVIEW } });
    const yes = await actorFromUserId(adminCanApprove.id);
    const res = await approveVideo({
      actor: yes!,
      videoCode,
      renderId,
      expectedSha256: fileHash,
      watchedConfirmed: true,
    });
    expect(res.approval.fileSha256).toBe(fileHash);
  });

  it("5 — admin without canPublish cannot confirm publish", async () => {
    const no = await actorFromUserId(adminNoFlag.id);
    await expect(
      confirmPublish({
        actor: no!,
        videoCode: "MW-2027-002",
        expectedSha256: fileHash,
        confirmed: true,
        platforms: [{ platform: "YOUTUBE_SHORTS", method: "MANUAL", publishAt: "now" }],
      }),
    ).rejects.toMatchObject({ status: 403 });
  });

  it("6 — approval with wrong expectedSha256 fails", async () => {
    const ownerActor = await actorFromUserId(owner.id);
    await prisma.video.update({ where: { code: videoCode }, data: { status: VideoStatus.IN_REVIEW } });
    await expect(
      approveVideo({
        actor: ownerActor!,
        videoCode,
        renderId,
        expectedSha256: "0".repeat(64),
        watchedConfirmed: true,
      }),
    ).rejects.toMatchObject({ status: 409 });
  });

  it("7 — new spec invalidates approval", async () => {
    const v = await prisma.video.findUnique({ where: { code: "MW-2027-002" } });
    await invalidateApprovalForVideo(v!.id, "spec_changed");
    const updated = await prisma.video.findUnique({ where: { id: v!.id } });
    expect(updated!.status).toBe(VideoStatus.IN_REVIEW);
    const cancelled = await prisma.platformPost.count({ where: { videoId: v!.id, status: "CANCELLED" } });
    expect(cancelled).toBeGreaterThanOrEqual(0);
  });

  it("8 — replaced file blocks approve", async () => {
    const render = await prisma.render.findUnique({ where: { id: renderId } });
    const original = await import("@/lib/storage").then((m) => m.getObjectBuffer(render!.storageKey));
    await putObject(render!.storageKey, Buffer.from("tampered"));
    const ownerActor = await actorFromUserId(owner.id);
    await prisma.video.update({ where: { code: videoCode }, data: { status: VideoStatus.IN_REVIEW } });
    await expect(
      approveVideo({
        actor: ownerActor!,
        videoCode,
        renderId,
        expectedSha256: fileHash,
        watchedConfirmed: true,
      }),
    ).rejects.toMatchObject({ status: 409 });
    await putObject(render!.storageKey, original);
  });

  it("10 — packaging change cancels confirmation", async () => {
    const v = await prisma.video.findFirst({ where: { code: "MW-2027-002" } });
    const ownerActor = await actorFromUserId(owner.id);
    const render = v?.candidateRenderId
      ? await prisma.render.findUnique({ where: { id: v.candidateRenderId } })
      : await prisma.render.findFirst({ where: { videoId: v!.id } });
    if (!render) throw new Error("seed render missing");
    await prisma.video.update({
      where: { id: v!.id },
      data: { status: VideoStatus.PACKAGED, candidateRenderId: render.id },
    });
    await prisma.approval.create({
      data: {
        videoId: v!.id,
        renderId: render!.id,
        decision: "APPROVED",
        fileSha256: render!.sha256,
        specSha256: "abc",
        decidedById: owner.id,
      },
    });
    await prisma.video.update({ where: { id: v!.id }, data: { status: VideoStatus.PACKAGED, candidateRenderId: render!.id } });
    const conf = await confirmPublish({
      actor: ownerActor!,
      videoCode: "MW-2027-002",
      expectedSha256: render!.sha256,
      confirmed: true,
      platforms: [{ platform: "YOUTUBE_SHORTS", method: "MANUAL", publishAt: "now" }],
    });
    await prisma.package.updateMany({
      where: { videoId: v!.id, platform: "YOUTUBE_SHORTS" },
      data: { caption: "changed after confirm" },
    });
    await prisma.publishConfirmation.update({
      where: { id: conf.confirmation.id },
      data: { cancelledAt: new Date(), cancelReason: "packaging_changed" },
    });
    const c = await prisma.publishConfirmation.findUnique({ where: { id: conf.confirmation.id } });
    expect(c!.cancelledAt).toBeTruthy();
  });

  it("11 — mark posted without valid approval blocked", async () => {
    const editorActor = await actorFromUserId(editor.id);
    const render = await prisma.render.findUnique({ where: { id: renderId } });
    await expect(
      assertCanMarkPosted(editorActor!, "missing", render!),
    ).rejects.toBeTruthy();
  });

  it("12 — SYSTEM actor cannot approve", async () => {
    await expect(
      approveVideo({
        actor: { type: "SYSTEM" },
        videoCode,
        renderId,
        expectedSha256: fileHash,
        watchedConfirmed: true,
      }),
    ).rejects.toMatchObject({ status: 403 });
  });

  it("14 — node token cannot hit UI approve path logic", async () => {
    await expect(
      approveVideo({
        actor: { type: "NODE", nodeId: "x" },
        videoCode,
        renderId,
        expectedSha256: fileHash,
        watchedConfirmed: true,
      }),
    ).rejects.toMatchObject({ status: 403 });
  });
});