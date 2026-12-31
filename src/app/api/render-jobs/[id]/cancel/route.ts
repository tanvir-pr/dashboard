import { RenderJobStatus } from "@prisma/client";
import { handleRoute, json } from "@/lib/api-helpers";
import { requireAction } from "@/lib/api-auth";
import { Action } from "@/lib/authorize";
import { prisma } from "@/lib/db";

export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handleRoute(async () => {
    await requireAction(Action.REQUEST_RENDER);
    const { id } = await params;
    const job = await prisma.renderJob.update({
      where: { id },
      data: { status: RenderJobStatus.CANCELLED },
    });
    return json({ job });
  });
}