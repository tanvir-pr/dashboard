import { ActorType } from "@prisma/client";
import { handleRoute, json } from "@/lib/api-helpers";
import { requireAction } from "@/lib/api-auth";
import { Action } from "@/lib/authorize";
import { prisma } from "@/lib/db";
import { AppError } from "@/lib/errors";
import { writeAudit } from "@/lib/audit";

export async function GET(_req: Request, { params }: { params: Promise<{ code: string }> }) {
  return handleRoute(async () => {
    await requireAction(Action.VIEW);
    const { code } = await params;
    const video = await prisma.video.findUnique({ where: { code } });
    if (!video) throw new AppError("NOT_FOUND", "Video not found", 404);
    const items = await prisma.comment.findMany({
      where: { videoId: video.id },
      orderBy: { createdAt: "desc" },
      take: 100,
    });
    return json({ items });
  });
}

export async function POST(req: Request, { params }: { params: Promise<{ code: string }> }) {
  return handleRoute(async () => {
    const actor = await requireAction(Action.COMMENT);
    if (actor.type !== "USER") throw new AppError("FORBIDDEN", "User required", 403);
    const { code } = await params;
    const body = await req.json();
    const video = await prisma.video.findUnique({ where: { code } });
    if (!video) throw new AppError("NOT_FOUND", "Video not found", 404);
    const comment = await prisma.comment.create({
      data: {
        videoId: video.id,
        body: body.body,
        timecodeMs: body.timecodeMs,
        renderId: body.renderId,
        blocking: body.blocking ?? false,
        authorType: ActorType.USER,
        authorId: actor.user.id,
      },
    });
    await writeAudit({
      actorType: ActorType.USER,
      actorId: actor.user.id,
      action: "comment.created",
      entityType: "comment",
      entityId: comment.id,
      pageId: video.pageId,
      summary: `Comment on ${code}`,
    });
    return json({ comment }, 201);
  });
}