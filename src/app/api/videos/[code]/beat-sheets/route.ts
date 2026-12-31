import { handleRoute, json } from "@/lib/api-helpers";
import { requireAction } from "@/lib/api-auth";
import { Action } from "@/lib/authorize";
import { prisma } from "@/lib/db";
import { createBeatSheet } from "@/server/services/beat-sheet-service";
import { AppError } from "@/lib/errors";

export async function GET(_req: Request, { params }: { params: Promise<{ code: string }> }) {
  return handleRoute(async () => {
    await requireAction(Action.VIEW);
    const { code } = await params;
    const video = await prisma.video.findUnique({ where: { code } });
    if (!video) throw new AppError("NOT_FOUND", "Video not found", 404);
    const items = await prisma.beatSheet.findMany({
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
    const sheet = await createBeatSheet({ actor, videoCode: code, body });
    return json({ beatSheet: sheet }, 201);
  });
}