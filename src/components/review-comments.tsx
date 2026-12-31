"use client";

import { useEffect, useState } from "react";

type Comment = { id: string; body: string; timecodeMs?: number | null; createdAt: string };

export function ReviewComments({ videoCode }: { videoCode: string }) {
  const [items, setItems] = useState<Comment[]>([]);
  const [body, setBody] = useState("");
  const [timecodeMs, setTimecodeMs] = useState("");

  async function load() {
    const res = await fetch(`/api/videos/${videoCode}/comments`);
    const data = await res.json();
    if (res.ok) setItems(data.items);
  }

  useEffect(() => {
    load();
  }, [videoCode]);

  async function submit() {
    await fetch(`/api/videos/${videoCode}/comments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        body,
        timecodeMs: timecodeMs ? Number(timecodeMs) : undefined,
      }),
    });
    setBody("");
    setTimecodeMs("");
    load();
  }

  return (
    <div className="rounded border border-zinc-800 p-3 text-sm">
      <p className="mb-2 font-medium">Comments</p>
      <ul className="mb-3 max-h-40 space-y-1 overflow-auto text-xs text-zinc-400">
        {items.map((c) => (
          <li key={c.id}>
            {c.timecodeMs != null ? `${(c.timecodeMs / 1000).toFixed(1)}s — ` : ""}
            {c.body}
          </li>
        ))}
      </ul>
      <textarea
        className="mb-2 w-full rounded border border-zinc-700 bg-zinc-900 p-2 text-xs"
        placeholder="Comment"
        value={body}
        onChange={(e) => setBody(e.target.value)}
      />
      <input
        className="mb-2 w-full rounded border border-zinc-700 bg-zinc-900 p-2 text-xs"
        placeholder="Timecode ms (optional)"
        value={timecodeMs}
        onChange={(e) => setTimecodeMs(e.target.value)}
      />
      <button type="button" className="rounded bg-zinc-700 px-3 py-1 text-xs" onClick={submit}>
        Add comment
      </button>
    </div>
  );
}