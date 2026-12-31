import { prisma } from "@/lib/db";

export async function listPages() {
  return prisma.page.findMany({ where: { archivedAt: null }, orderBy: { name: "asc" } });
}

export async function listVideos(where?: { status?: { in: import("@prisma/client").VideoStatus[] } }) {
  return prisma.video.findMany({
    where,
    include: { page: true },
    orderBy: { plannedPublishAt: "asc" },
    take: 100,
  });
}