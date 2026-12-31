"use client";

import { useEffect, useState } from "react";

export function ManualKit({ postId }: { postId: string }) {
  const [kit, setKit] = useState<Record<string, unknown> | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch(`/api/posts/${postId}/manual-kit`)
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) setError(d.error?.message ?? "Unavailable");
        else setKit(d);
      })
      .catch(() => setError("Unavailable"));
  }, [postId]);

  if (error) return <p className="text-sm text-amber-400">{error}</p>;
  if (!kit) return <p className="text-sm text-zinc-500">Loading manual kit…</p>;

  return (
    <a className="block rounded border border-zinc-800 p-3 text-sm" href={String(kit.videoUrl ?? "#")}>
      <p className="font-medium">Download approved video</p>
      <p className="text-xs text-zinc-500">Caption: {String(kit.caption)}</p>
      <p className="text-xs text-zinc-500">Hashtags: {(kit.hashtags as string[])?.join(" ")}</p>
    </a>
  );
}