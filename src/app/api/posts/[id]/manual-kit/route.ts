import { handleRoute, json } from "@/lib/api-helpers";
import { requireAction } from "@/lib/api-auth";
import { Action } from "@/lib/authorize";
import { prisma } from "@/lib/db";
import { signedUrl } from "@/lib/storage";
import { getValidApproval, recomputeRenderHash } from "@/lib/approval";
import { AppError } from "@/lib/errors";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  return handleRoute(async () => {
    await requireAction(Action.MANUAL_KIT);
    const { id } = await params;
    const post = await prisma.platformPost.findUnique({
      where: { id },
      include: { video: { include: { approvals: true, packages: true } } },
    });
    if (!post?.video) throw new AppError("NOT_FOUND", "Post not found", 404);
    const render = post.video.candidateRenderId
      ? await prisma.render.findUnique({ where: { id: post.video.candidateRenderId } })
      : null;
    const validity = await getValidApproval(post.video, render, post.video.approvals);
    if (!validity.valid) throw new AppError("APPROVAL_INVALID", validity.reason, 409);
    const pkg = post.video.packages.find((p) => p.platform === post.platform);
    return json({
      videoUrl: render ? signedUrl(render.storageKey) : null,
      title: pkg?.title,
      caption: pkg?.caption,
      hashtags: pkg?.hashtags,
      firstComment: pkg?.firstComment,
      fileSha256: render ? await recomputeRenderHash(render) : null,
    });
  });
}