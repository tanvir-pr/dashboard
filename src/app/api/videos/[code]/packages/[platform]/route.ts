import { handleRoute, json } from "@/lib/api-helpers";
import { requireAction } from "@/lib/api-auth";
import { Action } from "@/lib/authorize";
import { AppError } from "@/lib/errors";
import { prisma } from "@/lib/db";
import { Platform } from "@prisma/client";
import { upsertPackageDraft } from "@/server/services/packaging-service";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ code: string; platform: string }> },
) {
  return handleRoute(async () => {
    await requireAction(Action.VIEW);
    const { code, platform } = await params;
    const video = await prisma.video.findUnique({ where: { code } });
    if (!video) throw new AppError("NOT_FOUND", "Video not found", 404);
    const pkg = await prisma.package.findUnique({
      where: { videoId_platform: { videoId: video.id, platform: platform as Platform } },
    });
    return json({ package: pkg });
  });
}

export async function PUT(req: Request, { params }: { params: Promise<{ code: string; platform: string }> }) {
  return handleRoute(async () => {
    const actor = await requireAction(Action.PACKAGING);
    const { code, platform } = await params;
    if (!Object.values(Platform).includes(platform as Platform)) {
      throw new AppError("BAD_REQUEST", "Invalid platform", 400);
    }
    const body = await req.json();
    const pkg = await upsertPackageDraft({
      actor,
      videoCode: code,
      platform: platform as Platform,
      body,
    });
    return json({ package: pkg });
  });
}