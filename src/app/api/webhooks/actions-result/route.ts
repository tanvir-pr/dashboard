import { timingSafeEqual } from "crypto";
import { handleRoute, json } from "@/lib/api-helpers";
import { prisma } from "@/lib/db";
import { completeRenderJob } from "@/server/services/render-service";
import { RenderJobStatus } from "@prisma/client";
import { AppError } from "@/lib/errors";

function verifyActionsAuth(req: Request): boolean {
  const secret = process.env.ACTIONS_CALLBACK_SECRET?.trim();
  if (!secret) return false;
  const header = req.headers.get("x-actions-signature") ?? req.headers.get("X-Actions-Signature");
  if (!header) return false;
  try {
    return timingSafeEqual(Buffer.from(secret), Buffer.from(header));
  } catch {
    return false;
  }
}

export async function POST(req: Request) {
  return handleRoute(async () => {
    if (!verifyActionsAuth(req)) {
      throw new AppError("UNAUTHORIZED", "Invalid actions signature", 401);
    }
    const body = await req.json();
    const jobId = String(body.jobId ?? "");
    if (!jobId) throw new AppError("BAD_REQUEST", "jobId required", 400);

    const job = await prisma.renderJob.findUnique({ where: { id: jobId } });
    if (!job) throw new AppError("NOT_FOUND", "Job not found", 404);

    const actionsNode = await prisma.renderNode.findFirst({ where: { kind: "GITHUB_ACTIONS" } });
    const nodeId = actionsNode?.id ?? job.nodeId ?? "";

    if (body.fail) {
      await prisma.renderJob.update({
        where: { id: jobId },
        data: { status: RenderJobStatus.FAILED, errorMessage: String(body.fail.error ?? "actions_failed"), finishedAt: new Date() },
      });
      return json({ ok: true, failed: true });
    }

    const complete = body.complete;
    if (!complete?.files?.videoKey || !complete?.reportedSha256) {
      throw new AppError("BAD_REQUEST", "complete payload required", 400);
    }

    const render = await completeRenderJob({
      jobId,
      nodeId,
      storageKey: complete.files.videoKey,
      coverKey: complete.files.coverKey,
      reportedSha256: complete.reportedSha256,
      qc: complete.qc ?? {},
    });
    return json({ ok: true, render });
  });
}