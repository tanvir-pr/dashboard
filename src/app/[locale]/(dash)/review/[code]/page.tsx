import { prisma } from "@/lib/db";
import { signedUrl } from "@/lib/storage";
import { notFound } from "next/navigation";
import { ReviewActions } from "@/components/review-actions";
import { PackagingEditor } from "@/components/packaging-editor";
import { ReviewComments } from "@/components/review-comments";

export default async function ReviewDetailPage({ params }: { params: Promise<{ locale: string; code: string }> }) {
  const { code } = await params;
  const video = await prisma.video.findUnique({
    where: { code },
    include: {
      page: true,
      renders: { orderBy: { createdAt: "desc" }, take: 1 },
      approvals: { orderBy: { createdAt: "desc" }, take: 5 },
      packages: true,
    },
  });
  if (!video) notFound();
  const render = video.candidateRenderId
    ? await prisma.render.findUnique({ where: { id: video.candidateRenderId } })
    : video.renders[0];
  if (!render) notFound();

  const playUrl = signedUrl(render.storageKey, 600);

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div>
        <h1 className="text-xl font-semibold">
          {video.code} — {video.title}
        </h1>
        <p className="text-sm text-zinc-500">{video.page.name}</p>
        <video src={playUrl} controls className="mt-4 aspect-[9/16] max-h-[70vh] w-full bg-black" />
      </div>
      <div className="space-y-4 text-sm">
        <div className="rounded border border-zinc-800 p-3">
          <p className="font-medium">SHA-256</p>
          <code className="break-all text-xs text-emerald-400">{render.sha256}</code>
        </div>
        <div className="rounded border border-zinc-800 p-3">
          <p>QC: {render.qcStatus}</p>
          <p>
            {render.width}×{render.height} @ {render.fps}fps — {render.durationSec}s
          </p>
        </div>
        <ReviewActions videoCode={video.code} renderId={render.id} sha256={render.sha256} />
        <ReviewComments videoCode={video.code} />
        <PackagingEditor
          videoCode={video.code}
          initial={Object.fromEntries(
            video.packages.map((p) => [
              p.platform,
              { title: p.title ?? undefined, caption: p.caption ?? undefined, hashtags: p.hashtags, status: p.status },
            ]),
          )}
        />
        <div>
          <p className="mb-1 font-medium">Approval history</p>
          <ul className="text-xs text-zinc-400">
            {video.approvals.map((a) => (
              <li key={a.id}>
                {a.createdAt.toISOString()} {a.decision} {a.invalidatedAt ? "(invalidated)" : ""}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}