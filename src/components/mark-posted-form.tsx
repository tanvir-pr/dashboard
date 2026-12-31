"use client";

import { useState } from "react";

export function MarkPostedForm({ postId, platform }: { postId: string; platform: string }) {
  const [url, setUrl] = useState("");
  const [msg, setMsg] = useState<string | null>(null);

  async function submit() {
    const res = await fetch(`/api/posts/${postId}/mark-posted`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ url, publishedAt: new Date().toISOString() }),
    });
    const data = await res.json();
    setMsg(res.ok ? "Marked as posted" : data.error?.message ?? "Failed");
  }

  return (
    <fieldset className="space-y-2 rounded border border-zinc-800 p-3 text-sm">
      <legend>Mark as posted ({platform})</legend>
      <input
        className="w-full rounded border border-zinc-700 bg-zinc-900 px-2 py-1"
        placeholder="Platform URL"
        value={url}
        onChange={(e) => setUrl(e.target.value)}
      />
      <button type="button" className="rounded bg-emerald-600 px-3 py-1 text-sm" onClick={submit}>
        Mark as posted
      </button>
      {msg && <p className="text-xs text-zinc-300">{msg}</p>}
    </fieldset>
  );
}