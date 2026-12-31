import { handleRoute, json } from "@/lib/api-helpers";
import { requireAction } from "@/lib/api-auth";
import { Action } from "@/lib/authorize";
import { prisma } from "@/lib/db";
import { createSpecVersion } from "@/server/services/spec-service";
import { AppError } from "@/lib/errors";

export async function GET(_req: Request, { params }: { params: Promise<{ code: string }> }) {
  return handleRoute(async () => {
    await requireAction(Action.VIEW);
    const { code } = await params;
    const video = await prisma.video.findUnique({ where: { code } });
    if (!video) throw new AppError("NOT_FOUND", "Video not found", 404);
    const items = await prisma.sceneSpec.findMany({
      where: { videoId: video.id },
      orderBy: { version: "desc" },
    });
    return json({ items });
  });
}

export async function POST(req: Request, { params }: { params: Promise<{ code: string }> }) {
  return handleRoute(async () => {
    const actor = await requireAction(Action.WRITE_SPECS);
    const { code } = await params;
    const body = await req.json();
    const result = await createSpecVersion({ actor, videoCode: code, content: body.content });
    return json(result, 201);
  });
}