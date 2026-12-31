import { prisma } from "@/lib/db";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { RenderJobActions } from "@/components/render-job-actions";

export default async function ProductionPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations("app");
  const jobs = await prisma.renderJob.findMany({
    include: { video: true, spec: true, node: true, logs: { orderBy: { createdAt: "desc" }, take: 5 } },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
  const nodes = await prisma.renderNode.findMany();

  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-semibold">{t("nav.production")} — Render queue</h1>
      <table className="w-full text-left text-sm">
        <thead className="text-zinc-500">
          <tr>
            <th className="py-2">Video</th>
            <th>Spec</th>
            <th>Status</th>
            <th>Node</th>
            <th>Logs</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {jobs.map((j) => (
            <tr key={j.id} className="border-t border-zinc-800 align-top">
              <td className="py-2">
                <Link href={`/${locale}/videos/${j.video.code}`} className="text-sky-400">
                  {j.video.code}
                </Link>
              </td>
              <td>v{j.spec.version}</td>
              <td>{j.status}</td>
              <td>{j.node?.name ?? "—"}</td>
              <td className="max-w-xs text-xs text-zinc-500">
                {j.logs.map((l) => (
                  <div key={l.id}>
                    [{l.level}] {l.message}
                  </div>
                ))}
              </td>
              <td>
                <RenderJobActions jobId={j.id} status={j.status} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <section>
        <h2 className="mb-2 text-lg font-medium">Render nodes</h2>
        <div className="grid gap-3 md:grid-cols-2">
          {nodes.map((n) => (
            <div key={n.id} className="rounded border border-zinc-800 p-3 text-sm">
              <p className="font-medium">{n.name}</p>
              <p>Health: {n.health}</p>
              <p>Last heartbeat: {n.lastHeartbeatAt?.toISOString() ?? "Unavailable"}</p>
              <p className="text-xs text-zinc-500">{n.lastError}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}