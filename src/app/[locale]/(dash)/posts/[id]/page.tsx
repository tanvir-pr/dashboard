import { prisma } from "@/lib/db";
import { notFound } from "next/navigation";
import { MarkPostedForm } from "@/components/mark-posted-form";
import { ManualKit } from "@/components/manual-kit";

export default async function PostDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const post = await prisma.platformPost.findUnique({
    where: { id },
    include: { video: true },
  });
  if (!post) notFound();

  return (
    <div className="max-w-lg space-y-4">
      <h1 className="text-xl font-semibold">Manual posting</h1>
      <p className="text-sm text-zinc-400">
        {post.video?.code} · {post.platform}
      </p>
      <ManualKit postId={id} />
      <MarkPostedForm postId={id} platform={post.platform} />
    </div>
  );
}