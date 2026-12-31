import { actorFromNodeAuth } from "@/lib/node-auth";
import { handleRoute, json } from "@/lib/api-helpers";
import { prisma } from "@/lib/db";
import { NodeHealth } from "@prisma/client";

export async function POST(req: Request) {
  return handleRoute(async () => {
    const actor = await actorFromNodeAuth(req.headers.get("authorization"));
    const body = await req.json();
    const nodeId = actor.nodeId;
    await prisma.renderNode.update({
      where: { id: nodeId },
      data: {
        lastHeartbeatAt: new Date(),
        health: NodeHealth.ONLINE,
        agentVersion: body.agentVersion,
        osInfo: body.os,
        freeDiskMb: body.freeDiskMb,
        currentJobId: body.currentJobId,
        lastError: body.lastRunResult === "ok" ? null : body.lastRunResult,
      },
    });
    await prisma.heartbeat.create({
      data: { nodeId, payload: body },
    });
    const pendingJobs = await prisma.renderJob.count({ where: { status: "QUEUED" } });
    return json({ ok: true, serverTime: new Date().toISOString(), pendingJobs, config: { pollHintSec: 900 } });
  });
}