"use client";

import { useState } from "react";

export function ReviewActions({
  videoCode,
  renderId,
  sha256,
}: {
  videoCode: string;
  renderId: string;
  sha256: string;
}) {
  const [note, setNote] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function approve() {
    setLoading(true);
    setMessage(null);
    const res = await fetch(`/api/videos/${videoCode}/approve`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        renderId,
        expectedSha256: sha256,
        watchedConfirmed: true,
        note,
      }),
    });
    const data = await res.json();
    setLoading(false);
    if (!res.ok) setMessage(data.error?.message ?? "Failed");
    else setMessage("Approved");
  }

  return (
    <div className="space-y-2 rounded border border-zinc-700 p-3">
      <p className="font-medium">Approve this version</p>
      <textarea
        className="w-full rounded border border-zinc-700 bg-zinc-900 p-2 text-xs"
        placeholder="Note (optional)"
        value={note}
        onChange={(e) => setNote(e.target.value)}
      />
      <label className="flex items-center gap-2 text-xs">
        <input type="checkbox" defaultChecked id="watched" />
        I watched this version and approve this exact file.
      </label>
      <button
        type="button"
        disabled={loading}
        onClick={approve}
        className="rounded bg-emerald-600 px-3 py-1.5 text-sm font-medium disabled:opacity-50"
      >
        Approve
      </button>
      {message && <p className="text-xs text-zinc-300">{message}</p>}
    </div>
  );
}