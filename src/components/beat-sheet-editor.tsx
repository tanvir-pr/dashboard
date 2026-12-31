"use client";

import { useState } from "react";

const fields = ["hook", "setup", "struggle", "turn", "loopEnding", "emotionalArc", "soundPlan", "notes"] as const;

export function BeatSheetEditor({
  videoCode,
  latest,
}: {
  videoCode: string;
  latest?: Record<string, string | null | undefined> | null;
}) {
  const [form, setForm] = useState<Record<string, string | null | undefined>>(latest ?? {});
  const [message, setMessage] = useState<string | null>(null);

  async function save() {
    const res = await fetch(`/api/videos/${videoCode}/beat-sheets`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const data = await res.json();
    setMessage(res.ok ? `Saved version ${data.beatSheet.version}` : data.error?.message ?? "Failed");
  }

  return (
    <div className="max-w-2xl space-y-3">
      {fields.map((f) => (
        <label key={f} className="block text-sm">
          <span className="text-zinc-400">{f}</span>
          <textarea
            className="mt-1 w-full rounded border border-zinc-800 bg-zinc-900 p-2 text-sm"
            rows={f === "notes" ? 3 : 2}
            value={form[f] ?? ""}
            onChange={(e) => setForm({ ...form, [f]: e.target.value })}
          />
        </label>
      ))}
      <button type="button" className="rounded bg-white px-3 py-1.5 text-sm text-black" onClick={save}>
        Save new version
      </button>
      {message && <p className="text-sm text-zinc-300">{message}</p>}
    </div>
  );
}