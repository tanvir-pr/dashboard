import {
  ActorType,
  PackagingStatus,
  Platform,
  PostStatus,
  PublishMethod,
  VideoStatus,
} from "@prisma/client";
import { prisma } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { authorize, Action, requireRecentAuth, type Actor } from "@/lib/authorize";
import { getValidApproval, packagingSnapshotHash, recomputeRenderHash } from "@/lib/approval";
import { writeAudit } from "@/lib/audit";

export async function confirmPublish(params: {
  actor: Actor;
  videoCode: string;
  expectedSha256: string;
  confirmed: boolean;
  platforms: Array<{ platform: Platform; method: PublishMethod; publishAt: string }>;
  ip?: string;
}) {
  if (params.actor.type === "AGENT") {
    throw new AppError("AGENT_FORBIDDEN", "Agents cannot approve or publish.", 403);
  }
  if (params.actor.type !== "USER" || !authorize(params.actor, Action.PUBLISH_CONFIRM)) {
    throw new AppError("NOT_ALLOWED_TO_PUBLISH", "Not allowed to publish", 403);
  }
  const user = params.actor.user;
  if (!requireRecentAuth(user)) throw new AppError("REAUTH_REQUIRED", "Re-authentication required", 403);
  if (!params.confirmed) throw new AppError("INVALID_STATE", "Confirmation required", 400);

  const video = await prisma.video.findUnique({
    where: { code: params.videoCode },
    include: {
      approvals: true,
      packages: true,
      page: { include: { accounts: true } },
    },
  });
  if (!video) throw new AppError("NOT_FOUND", "Video not found", 404);

  const render = video.candidateRenderId
    ? await prisma.render.findUnique({ where: { id: video.candidateRenderId } })
    : null;
  const validity = await getValidApproval(video, render, video.approvals);
  if (!validity.valid) throw new AppError("APPROVAL_INVALID", validity.reason, 409);
  if (!render) throw new AppError("INVALID_STATE", "No render", 409);

  const fileHash = await recomputeRenderHash(render);
  if (fileHash !== params.expectedSha256) throw new AppError("HASH_MISMATCH", "Hash mismatch", 409);

  for (const p of params.platforms) {
    const pkg = video.packages.find((x) => x.platform === p.platform);
    if (!pkg || pkg.status !== PackagingStatus.READY) {
      throw new AppError("PACKAGING_INCOMPLETE", `Packaging not ready for ${p.platform}`, 409);
    }
  }

  const packagingHashes: Record<string, string> = {};
  for (const pkg of video.packages) {
    packagingHashes[pkg.platform] = packagingSnapshotHash(pkg);
  }

  const result = await prisma.$transaction(async (tx) => {
    const confirmation = await tx.publishConfirmation.create({
      data: {
        videoId: video.id,
        approvalId: validity.approval.id,
        fileSha256: fileHash,
        platforms: params.platforms.map((x) => x.platform),
        schedule: Object.fromEntries(
          params.platforms.map((x) => [x.platform, x.publishAt]),
        ) as never,
        packagingHashes: packagingHashes as never,
        confirmedById: user.id,
      },
    });

    const posts = [];
    let anyScheduled = false;
    for (const row of params.platforms) {
      const account = video.page.accounts.find((a) => a.platform === row.platform);
      if (!account) throw new AppError("CONNECTION_MISSING", `No account for ${row.platform}`, 409);
      const method = row.method === PublishMethod.API && !account.apiEnabled ? PublishMethod.MANUAL : row.method;
      const isManual = method === PublishMethod.MANUAL || row.platform === Platform.TIKTOK;
      const scheduledAt = row.publishAt === "now" ? null : new Date(row.publishAt);
      if (scheduledAt && scheduledAt > new Date()) anyScheduled = true;
      const post = await tx.platformPost.create({
        data: {
          videoId: video.id,
          accountId: account.id,
          platform: row.platform,
          confirmationId: confirmation.id,
          method,
          status: isManual ? PostStatus.MANUAL_PENDING : PostStatus.CONFIRMED,
          scheduledAt: scheduledAt ?? undefined,
        },
      });
      posts.push(post);
    }

    await tx.video.update({
      where: { id: video.id },
      data: {
        status: anyScheduled ? VideoStatus.SCHEDULED : VideoStatus.PUBLISH_CONFIRMED,
      },
    });

    return { confirmation, posts };
  });

  await writeAudit({
    actorType: ActorType.USER,
    actorId: user.id,
    action: "publish.confirm",
    entityType: "video",
    entityId: video.id,
    pageId: video.pageId,
    summary: `Publish confirmed for ${video.code}`,
    ip: params.ip,
  });

  return result;
}

export async function markPostPosted(params: {
  actor: Actor;
  postId: string;
  url: string;
  publishedAt: string;
  note?: string;
}) {
  if (params.actor.type === "AGENT") {
    throw new AppError("AGENT_FORBIDDEN", "Agents cannot approve or publish.", 403);
  }
  if (params.actor.type !== "USER" || !authorize(params.actor, Action.MARK_POSTED)) {
    throw new AppError("FORBIDDEN", "Not allowed", 403);
  }

  const post = await prisma.platformPost.findUnique({
    where: { id: params.postId },
    include: { video: { include: { approvals: true } } },
  });
  if (!post || !post.video) throw new AppError("NOT_FOUND", "Post not found", 404);

  const render = post.video.candidateRenderId
    ? await prisma.render.findUnique({ where: { id: post.video.candidateRenderId } })
    : null;
  const validity = await getValidApproval(post.video, render, post.video.approvals);
  if (!validity.valid) throw new AppError("APPROVAL_INVALID", validity.reason, 409);

  validatePostUrl(post.platform, params.url);

  await prisma.platformPost.update({
    where: { id: post.id },
    data: {
      url: params.url,
      publishedAt: new Date(params.publishedAt),
      status: PostStatus.PUBLISHED,
      markedById: params.actor.user.id,
    },
  });

  await writeAudit({
    actorType: ActorType.USER,
    actorId: params.actor.user.id,
    action: "post.mark_posted",
    entityType: "platform_post",
    entityId: post.id,
    summary: `Marked posted: ${params.url}`,
  });
}

function validatePostUrl(platform: Platform, url: string) {
  const hosts: Record<Platform, RegExp> = {
    YOUTUBE_SHORTS: /youtube\.com|youtu\.be/i,
    FACEBOOK_REELS: /facebook\.com|fb\.watch/i,
    INSTAGRAM_REELS: /instagram\.com/i,
    TIKTOK: /tiktok\.com/i,
  };
  if (!hosts[platform].test(url)) {
    throw new AppError("VALIDATION", `URL must be a ${platform} link`, 400);
  }
}