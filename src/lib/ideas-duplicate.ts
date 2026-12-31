import { prisma } from "./db";

function normalize(s: string) {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9\u0980-\u09FF]+/gi, " ")
    .trim();
}

export async function findDuplicateWarning(title: string, summary: string): Promise<string | null> {
  const nTitle = normalize(title);
  const nSummary = normalize(summary).slice(0, 80);
  const ideas = await prisma.idea.findMany({
    where: { status: { not: "ARCHIVED" } },
    include: { page: true },
    take: 500,
  });
  for (const idea of ideas) {
    const otherTitle = normalize(idea.title);
    if (otherTitle === nTitle || otherTitle.includes(nTitle) || nTitle.includes(otherTitle)) {
      return `Possible duplicate of "${idea.title}" on ${idea.page?.name ?? "unassigned"}`;
    }
    if (nSummary && normalize(idea.summary).includes(nSummary)) {
      return `Possible duplicate of "${idea.title}" on ${idea.page?.name ?? "unassigned"}`;
    }
  }
  const videos = await prisma.video.findMany({ take: 500 });
  for (const v of videos) {
    if (normalize(v.title) === nTitle) {
      return `Possible duplicate of video "${v.title}" (${v.code})`;
    }
  }
  return null;
}