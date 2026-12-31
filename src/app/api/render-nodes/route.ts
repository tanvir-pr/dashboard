import { handleRoute, json } from "@/lib/api-helpers";
import { requireAction } from "@/lib/api-auth";
import { Action } from "@/lib/authorize";
import { prisma } from "@/lib/db";
import { NodeHealth } from "@prisma/client";

export async function GET() {
  return handleRoute(async () => {
    await requireAction(Action.VIEW);
    const nodes = await prisma.renderNode.findMany({
      include: { heartbeats: { orderBy: { receivedAt: "desc" }, take: 20 } },
    });
    const thresholdHours = Number(process.env.FALLBACK_HEARTBEAT_HOURS ?? 12);
    const now = Date.now();
    const enriched = nodes.map((n) => {
      let health = n.health;
      if (n.lastHeartbeatAt) {
        const ageH = (now - n.lastHeartbeatAt.getTime()) / 3600000;
        if (ageH > thresholdHours) health = NodeHealth.OFFLINE;
        else if (ageH > 2) health = NodeHealth.STALE;
        else health = NodeHealth.ONLINE;
      }
      const { tokenHash: _th, tokenPrefix: _tp, ...safe } = n;
      void _th;
      void _tp;
      return { ...safe, health };
    });
    return json({ items: enriched });
  });
}