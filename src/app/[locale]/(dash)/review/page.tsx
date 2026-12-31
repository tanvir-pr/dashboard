import { listVideos } from "@/lib/page-factory";
import { VideoStatus } from "@prisma/client";
import { getTranslations } from "next-intl/server";
import Link from "next/link";

export default async function ReviewQueuePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations("app");
  const videos = await listVideos({ status: { in: [VideoStatus.IN_REVIEW, VideoStatus.CHANGES_REQUESTED] } });
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">{t("nav.review")}</h1>
      {videos.length === 0 ? (
        <p className="text-zinc-500">Nothing to review right now.</p>
      ) : (
        <ul className="divide-y divide-zinc-800 rounded border border-zinc-800">
          {videos.map((v) => (
            <li key={v.id} className="flex justify-between px-3 py-2 text-sm">
              <span>
                {v.page.name} — {v.title}
              </span>
              <Link href={`/${locale}/review/${v.code}`} className="text-sky-400">
                Review
              </Link>
              {" · "}
              <Link href={`/${locale}/videos/${v.code}`} className="text-zinc-400">
                Production
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}