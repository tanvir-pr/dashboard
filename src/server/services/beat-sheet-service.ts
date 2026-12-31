import { ActorType } from "@prisma/client";
import { prisma } from "@/lib/db";
import { AppError } from "@/lib/errors";
import type { Actor } from "@/lib/authorize";

export async function createBeatSheet(params: {
  actor: Actor;
  videoCode: string;
  body: Record<string, unknown>;
}) {
  const video = await prisma.video.findUnique({ where: { code: params.videoCode } });
  if (!video) throw new AppError("NOT_FOUND", "Video not found", 404);
  const latest = await prisma.beatSheet.findFirst({
    where: { videoId: video.id },
    orderBy: { version: "desc" },
  });
  const version = (latest?.version ?? 0) + 1;
  const authorType =
    params.actor.type === "AGENT" ? ActorType.AGENT : params.actor.type === "USER" ? ActorType.USER : ActorType.SYSTEM;
  const authorId =
    params.actor.type === "USER"
      ? params.actor.user.id
      : params.actor.type === "AGENT"
        ? params.actor.keyId
        : undefined;
  const body = params.body;

  return prisma.beatSheet.create({
    data: {
      videoId: video.id,
      version,
      hook: body.hook as string | undefined,
      setup: body.setup as string | undefined,
      struggle: body.struggle as string | undefined,
      turn: body.turn as string | undefined,
      loopEnding: body.loopEnding as string | undefined,
      emotionalArc: body.emotionalArc as string | undefined,
      spotlightLines: body.spotlightLines as object | undefined,
      soundPlan: body.soundPlan as string | undefined,
      notes: body.notes as string | undefined,
      authorType,
      authorId,
    },
  });
}