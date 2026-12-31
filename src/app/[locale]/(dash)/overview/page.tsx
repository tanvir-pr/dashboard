import { prisma } from "@/lib/db";
import { withDatabase } from "@/lib/safe-prisma";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { VideoStatus, type AuditLog, type RenderNode, type Video, type Page } from "@prisma/client";

type VideoWithPage = Video & { page: Page };

export default async function OverviewPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations("app");

  const empty = {
    needsApproval: [] as VideoWithPage[],
    readyToPublish: [] as VideoWithPage[],
    inReview: 0,
    nodes: [] as RenderNode[],
    recentAudit: [] as AuditLog[],
  };

  const data = await withDatabase(empty, async () => {
    const [needsApproval, readyToPublish, inReview, nodes, recentAudit] = await Promise.all([
      prisma.video.findMany({
        where: { status: VideoStatus.IN_REVIEW },
        include: { page: true },
        take: 10,
        orderBy: { updatedAt: "asc" },
      }),
      prisma.video.findMany({
        where: { status: { in: [VideoStatus.APPROVED, VideoStatus.PACKAGED] } },
        take: 10,
        include: { page: true },
      }),
      prisma.video.count({ where: { status: VideoStatus.IN_REVIEW } }),
      prisma.renderNode.findMany(),
      prisma.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 20 }),
    ]);
    return { needsApproval, readyToPublish, inReview, nodes, recentAudit };
  });

  const { needsApproval, readyToPublish, inReview, nodes, recentAudit } = data;

  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-semibold">{t("nav.overview")}</h1>

      <section className="grid gap-4 md:grid-cols-3">
        <StatCard title="Needs your approval" value={String(inReview)} />
        <StatCard title="Ready to publish" value={String(readyToPublish.length)} />
        <StatCard title="Platform views (7d)" value={t("noDataSynced")} />
      </section>

      <section>
        <h2 className="mb-2 text-lg font-medium">Needs your approval</h2>
        {needsApproval.length === 0 ? (
          <p className="text-sm text-zinc-500">Nothing to review right now.</p>
        ) : (
          <ul className="divide-y divide-zinc-800 rounded border border-zinc-800">
            {needsApproval.map((v) => (
              <li key={v.id} className="flex items-center justify-between px-3 py-2 text-sm">
                <span>
                  {v.page.name} — {v.title}{" "}
                  <span className="text-zinc-500">({v.code})</span>
                </span>
                <Link className="text-sky-400 hover:underline" href={`/${locale}/review/${v.code}`}>
                  Review
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h2 className="mb-2 text-lg font-medium">Render node health</h2>
        {nodes.length === 0 ? (
          <p className="text-sm text-zinc-500">No render nodes registered yet.</p>
        ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {nodes.map((n) => (
            <div key={n.id} className="rounded border border-zinc-800 bg-zinc-900/50 p-3 text-sm">
              <p className="font-medium">{n.name}</p>
              <p className="text-zinc-400">Status: {n.health}</p>
              <p className="text-zinc-500">
                Last heartbeat: {n.lastHeartbeatAt?.toISOString() ?? t("statsUnavailable")}
              </p>
            </div>
          ))}
        </div>
        )}
      </section>

      <section>
        <h2 className="mb-2 text-lg font-medium">Recent activity</h2>
        {recentAudit.length === 0 ? (
          <p className="text-sm text-zinc-500">No activity logged yet.</p>
        ) : (
        <ul className="max-h-64 space-y-1 overflow-auto text-sm text-zinc-400">
          {recentAudit.map((a) => (
            <li key={a.id}>
              {a.createdAt.toISOString()} — {a.summary}
            </li>
          ))}
        </ul>
        )}
      </section>
    </div>
  );
}

function StatCard({ title, value }: { title: string; value: string }) {
  return (
    <div className="rounded-lg border border-zinc-800 bg-zinc-900/40 p-4">
      <p className="text-sm text-zinc-400">{title}</p>
      <p className="mt-1 text-2xl font-semibold">{value}</p>
    </div>
  );
}
