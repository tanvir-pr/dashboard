"use client";

import { useState } from "react";

export function GithubSyncButton() {
  const [msg, setMsg] = useState<string | null>(null);
  async function sync() {
    const res = await fetch("/api/connections/github/sync", { method: "POST" });
    const data = await res.json();
    setMsg(data.simulated ? "Sync skipped (no GitHub credentials)" : `Synced — ${data.specsImported ?? 0} specs`);
  }
  return (
    <div>
      <button type="button" className="mt-2 rounded bg-white px-3 py-1 text-sm text-black" onClick={sync}>
        Sync now
      </button>
      {msg && <p className="mt-1 text-xs text-zinc-300">{msg}</p>}
    </div>
  );
}