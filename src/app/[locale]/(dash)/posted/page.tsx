import { prisma } from "@/lib/db";
import { getTranslations } from "next-intl/server";

export default async function PostedPage() {
  const t = await getTranslations("app");
  const posts = await prisma.platformPost.findMany({
    where: { status: "PUBLISHED" },
    include: { video: true, account: { include: { page: true } }, metrics: { orderBy: { capturedAt: "desc" }, take: 1 } },
    orderBy: { publishedAt: "desc" },
    take: 100,
  });

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">{t("nav.posted")}</h1>
      <table className="w-full text-left text-sm">
        <thead className="text-zinc-500">
          <tr>
            <th>Video</th>
            <th>Platform</th>
            <th>Posted</th>
            <th>URL</th>
            <th>Metrics</th>
          </tr>
        </thead>
        <tbody>
          {posts.map((p) => (
            <tr key={p.id} className="border-t border-zinc-800">
              <td className="py-2">{p.video?.title}</td>
              <td>{p.platform}</td>
              <td>{p.publishedAt?.toISOString() ?? "—"}</td>
              <td>
                {p.url ? (
                  <a href={p.url} className="text-sky-400">
                    link
                  </a>
                ) : (
                  "—"
                )}
              </td>
              <td>{p.metrics[0]?.views ?? t("statsUnavailable")}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}