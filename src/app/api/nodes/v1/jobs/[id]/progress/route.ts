import { actorFromNodeAuth } from "@/lib/node-auth";
import { handleRoute, json } from "@/lib/api-helpers";
import { prisma } from "@/lib/db";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handleRoute(async () => {
    await actorFromNodeAuth(req.headers.get("authorization"));
    const { id } = await params;
    const body = await req.json();
    if (body.logs?.length) {
      await prisma.renderLog.createMany({
        data: body.logs.map((l: { level: string; message: string }) => ({
          jobId: id,
          level: l.level,
          message: l.message,
        })),
      });
    }
    if (body.status) {
      await prisma.renderJob.update({ where: { id }, data: { status: body.status } });
    }
    return json({ ok: true });
  });
}