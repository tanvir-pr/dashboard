import { NextResponse } from "next/server";
import { actorFromNodeAuth } from "@/lib/node-auth";
import { handleRoute, json } from "@/lib/api-helpers";
import { claimNextJob } from "@/server/services/node-service";

export async function GET(req: Request) {
  return handleRoute(async () => {
    const actor = await actorFromNodeAuth(req.headers.get("authorization"));
    const job = await claimNextJob(actor.nodeId);
    if (!job) return new NextResponse(null, { status: 204 });
    return json({
      job: {
        id: job.id,
        videoCode: job.video.code,
        specVersion: job.spec.version,
        leaseExpiresAt: job.leaseExpiresAt,
      },
      spec: job.spec.content,
      outputNaming: `${job.video.code}_v${job.spec.version}`,
    });
  });
}