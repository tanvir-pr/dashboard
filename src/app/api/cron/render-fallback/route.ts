import { RenderJobStatus, NodeHealth } from "@prisma/client";
import { prisma } from "@/lib/db";

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) {
    return new Response("Cron not configured", { status: 503 });
  }
  const auth = req.headers.get("authorization");
  if (auth !== `Bearer ${secret}`) {
    return new Response("Unauthorized", { status: 401 });
  }
  const thresholdHours = Number(process.env.FALLBACK_HEARTBEAT_HOURS ?? 12);
  const laptop = await prisma.renderNode.findFirst({ where: { kind: "LAPTOP" } });
  let offline = true;
  if (laptop?.lastHeartbeatAt) {
    offline = Date.now() - laptop.lastHeartbeatAt.getTime() > thresholdHours * 3600000;
  }
  const queued = await prisma.renderJob.findMany({
    where: { status: RenderJobStatus.QUEUED, fallbackDispatchedAt: null },
    take: 20,
  });
  let dispatched = 0;
  for (const job of queued) {
    if (offline) {
      await prisma.renderJob.update({
        where: { id: job.id },
        data: {
          fallbackDispatchedAt: new Date(),
          targetNode: "GITHUB_ACTIONS",
          errorMessage: "fallback_dispatched_simulated",
        },
      });
      dispatched++;
    }
  }
  if (laptop && offline) {
    await prisma.renderNode.update({ where: { id: laptop.id }, data: { health: NodeHealth.OFFLINE } });
  }
  return Response.json({ ok: true, offline, dispatched, simulated: true });
}