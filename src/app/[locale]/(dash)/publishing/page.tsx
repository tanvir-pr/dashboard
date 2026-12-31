import { prisma } from "@/lib/db";
import Link from "next/link";

export default async function PublishingPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const posts = await prisma.platformPost.findMany({
    where: { status: { in: ["MANUAL_PENDING", "CONFIRMED", "SCHEDULED", "FAILED"] } },
    include: { video: true, account: true },
    orderBy: { updatedAt: "desc" },
  });

  const columns = ["MANUAL_PENDING", "SCHEDULED", "CONFIRMED", "FAILED"] as const;

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Publishing</h1>
      <div className="grid gap-3 md:grid-cols-4">
        {columns.map((col) => (
          <div key={col} className="rounded border border-zinc-800 p-2">
            <p className="mb-2 text-xs font-medium text-zinc-500">{col}</p>
            <ul className="space-y-2 text-xs">
              {posts
                .filter((p) => p.status === col)
                .map((p) => (
                  <li key={p.id} className="rounded bg-zinc-900 p-2">
                    {p.video?.code} · {p.platform}
                    <div>
                      <Link href={`/${locale}/posts/${p.id}`} className="text-sky-400">
                        Manual kit / mark posted
                      </Link>
                    </div>
                  </li>
                ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}