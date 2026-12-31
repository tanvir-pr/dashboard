import { ActorType, VideoStatus } from "@prisma/client";
import { prisma } from "@/lib/db";

export async function invalidateApprovalForVideo(videoId: string, reason: string) {
  const video = await prisma.video.findUnique({
    where: { id: videoId },
    include: { approvals: true, posts: true },
  });
  if (!video) return;
  const active = video.approvals.filter((a) => !a.invalidatedAt && !a.revokedAt);
  if (active.length === 0 && video.status !== VideoStatus.APPROVED) return;

  await prisma.$transaction(async (tx) => {
    for (const a of active) {
      await tx.approval.update({
        where: { id: a.id },
        data: { invalidatedAt: new Date(), invalidatedReason: reason },
      });
    }
    await tx.publishConfirmation.updateMany({
      where: { videoId, cancelledAt: null },
      data: { cancelledAt: new Date(), cancelReason: reason },
    });
    await tx.platformPost.updateMany({
      where: { videoId, status: { in: ["SCHEDULED", "CONFIRMED", "MANUAL_PENDING"] } },
      data: { status: "CANCELLED", lastError: reason },
    });
    const invalidateStatuses: VideoStatus[] = [
      VideoStatus.APPROVED,
      VideoStatus.PACKAGED,
      VideoStatus.PUBLISH_CONFIRMED,
      VideoStatus.SCHEDULED,
      VideoStatus.PUBLISH_FAILED,
    ];
    if (invalidateStatuses.includes(video.status)) {
      await tx.video.update({
        where: { id: videoId },
        data: { status: VideoStatus.IN_REVIEW, currentApprovalId: null },
      });
      await tx.statusChange.create({
        data: {
          videoId,
          fromStatus: video.status,
          toStatus: VideoStatus.IN_REVIEW,
          actorType: ActorType.SYSTEM,
          reason,
        },
      });
    }
  });
}