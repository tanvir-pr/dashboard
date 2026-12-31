"use client";

import { useState } from "react";

const PLATFORMS = ["YOUTUBE_SHORTS", "TIKTOK", "INSTAGRAM_REELS", "FACEBOOK_REELS"] as const;

export function PackagingEditor({
  videoCode,
  initial,
}: {
  videoCode: string;
  initial: Record<string, { caption?: string; title?: string; hashtags?: string[]; status?: string }>;
}) {
  const [platform, setPlatform] = useState<(typeof PLATFORMS)[number]>("YOUTUBE_SHORTS");
  const [title, setTitle] = useState(initial.YOUTUBE_SHORTS?.title ?? "");
  const [caption, setCaption] = useState(initial.YOUTUBE_SHORTS?.caption ?? "");
  const [hashtags, setHashtags] = useState((initial.YOUTUBE_SHORTS?.hashtags ?? []).join(" "));
  const [msg, setMsg] = useState<string | null>(null);

  function loadPlatform(p: (typeof PLATFORMS)[number]) {
    setPlatform(p);
    const pkg = initial[p] ?? {};
    setTitle(pkg.title ?? "");
    setCaption(pkg.caption ?? "");
    setHashtags((pkg.hashtags ?? []).join(" "));
  }

  async function save(markReady: boolean) {
    setMsg(null);
    const res = await fetch(`/api/videos/${videoCode}/packages/${platform}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title,
        caption,
        hashtags: hashtags.split(/\s+/).filter(Boolean),
        status: markReady ? "READY" : "DRAFT",
      }),
    });
    const data = await res.json();
    setMsg(res.ok ? "Saved" : data.error?.message ?? "Failed");
  }

  return (
    <ul className="space-y-2 rounded border border-zinc-800 p-3 text-sm">
      <li className="flex flex-wrap gap-2">
        {PLATFORMS.map((p) => (
          <button
            key={p}
            type="button"
            className={`rounded px-2 py-0.5 text-xs ${platform === p ? "bg-white text-black" : "bg-zinc-800"}`}
            onClick={() => loadPlatform(p)}
          >
            {p}
          </button>
        ))}
      </li>
      {platform === "YOUTUBE_SHORTS" && (
        <li>
          <input
            className="w-full rounded border border-zinc-700 bg-zinc-900 px-2 py-1 text-xs"
            placeholder="Title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </li>
      )}
      <li>
        <textarea
          className="w-full rounded border border-zinc-700 bg-zinc-900 px-2 py-1 text-xs"
          rows={4}
          placeholder="Caption / description"
          value={caption}
          onChange={(e) => setCaption(e.target.value)}
        />
      </li>
      <li>
        <input
          className="w-full rounded border border-zinc-700 bg-zinc-900 px-2 py-1 text-xs"
          placeholder="Hashtags (space-separated)"
          value={hashtags}
          onChange={(e) => setHashtags(e.target.value)}
        />
      </li>
      <li className="flex gap-2">
        <button type="button" className="rounded bg-zinc-700 px-3 py-1 text-xs" onClick={() => save(false)}>
          Save draft
        </button>
        <button type="button" className="rounded bg-emerald-700 px-3 py-1 text-xs" onClick={() => save(true)}>
          Mark READY
        </button>
      </li>
      {msg && <p className="text-xs text-zinc-300">{msg}</p>}
    </ul>
  );
}