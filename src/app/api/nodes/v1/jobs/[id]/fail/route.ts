import { RenderJobStatus } from "@prisma/client";
import { actorFromNodeAuth } from "@/lib/node-auth";
import { handleRoute, json } from "@/lib/api-helpers";
import { prisma } from "@/lib/db";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handleRoute(async () => {
    await actorFromNodeAuth(req.headers.get("authorization"));
    const { id } = await params;
    const body = await req.json();
    const job = await prisma.renderJob.update({
      where: { id },
      data: { status: RenderJobStatus.FAILED, errorMessage: body.error ?? "failed", finishedAt: new Date() },
    });
    return json({ job });
  });
}