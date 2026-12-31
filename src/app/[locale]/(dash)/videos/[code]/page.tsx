import { prisma } from "@/lib/db";
import { notFound } from "next/navigation";
import Link from "next/link";
import { SpecEditor } from "@/components/spec-editor";
import { BeatSheetEditor } from "@/components/beat-sheet-editor";

export default async function VideoDetailPage({
  params,
}: {
  params: Promise<{ locale: string; code: string }>;
}) {
  const { locale, code } = await params;
  const video = await prisma.video.findUnique({
    where: { code },
    include: {
      page: true,
      specs: { orderBy: { version: "desc" }, take: 1 },
      beatSheets: { orderBy: { version: "desc" }, take: 1 },
      renderJobs: { orderBy: { createdAt: "desc" }, take: 5 },
    },
  });
  if (!video) notFound();

  const specJson = JSON.stringify(video.specs[0]?.content ?? {}, null, 2);
  const sheet = video.beatSheets[0];
  const latestBeat = sheet
    ? {
        hook: sheet.hook,
        setup: sheet.setup,
        struggle: sheet.struggle,
        turn: sheet.turn,
        loopEnding: sheet.loopEnding,
        emotionalArc: sheet.emotionalArc,
        soundPlan: sheet.soundPlan,
        notes: sheet.notes,
      }
    : null;

  return (
    <div className="space-y-8">
      <header>
        <p className="text-sm text-zinc-500">
          <Link href={`/${locale}/pages`}>{video.page.name}</Link>
        </p>
        <h1 className="text-2xl font-semibold">
          {video.code} — {video.title}
        </h1>
        <p className="text-sm text-zinc-400">
          Status: {video.status} ·{" "}
          <Link className="text-sky-400" href={`/${locale}/review/${video.code}`}>
            Open review
          </Link>
        </p>
      </header>

      <section>
        <h2 className="mb-3 text-lg font-medium">Beat sheet</h2>
        <BeatSheetEditor videoCode={video.code} latest={latestBeat} />
      </section>

      <section>
        <h2 className="mb-3 text-lg font-medium">Scene spec</h2>
        <SpecEditor videoCode={video.code} initial={specJson} />
      </section>

      <section>
        <h2 className="mb-3 text-lg font-medium">Recent render jobs</h2>
        <ul className="text-sm text-zinc-400">
          {video.renderJobs.map((j) => (
            <li key={j.id}>
              {j.status} — {j.createdAt.toISOString()}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}