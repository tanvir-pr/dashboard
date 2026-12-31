"use client";

import CodeMirror from "@uiw/react-codemirror";
import { json } from "@codemirror/lang-json";
import { useState } from "react";

export function SpecEditor({ videoCode, initial }: { videoCode: string; initial: string }) {
  const [content, setContent] = useState(initial);
  const [validation, setValidation] = useState<{
    isValid: boolean;
    errors: { path: string; message: string }[];
    warnings: { path: string; message: string }[];
  } | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function validate() {
    const parsed = JSON.parse(content);
    const res = await fetch("/api/specs/validate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ videoCode, content: parsed }),
    });
    const data = await res.json();
    setValidation(data);
  }

  async function save() {
    setMessage(null);
    const parsed = JSON.parse(content);
    const res = await fetch(`/api/videos/${videoCode}/specs`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content: parsed }),
    });
    const data = await res.json();
    if (!res.ok) setMessage(data.error?.message ?? "Save failed");
    else setMessage(data.approvalInvalidated ? "Saved — approval invalidated" : `Saved v${data.spec.version}`);
    setValidation(data.spec ? { isValid: data.spec.isValid, errors: [], warnings: [] } : null);
  }

  async function queueRender() {
    const res = await fetch("/api/render-jobs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ videoCode }),
    });
    const data = await res.json();
    setMessage(res.ok ? "Render queued" : data.error?.message ?? "Queue failed");
  }

  let preview: Record<string, unknown> | null = null;
  try {
    preview = JSON.parse(content) as Record<string, unknown>;
  } catch {
    preview = null;
  }

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <div>
        <CodeMirror value={content} height="420px" theme="dark" extensions={[json()]} onChange={setContent} />
        <div className="mt-2 flex gap-2">
          <button type="button" className="rounded bg-zinc-800 px-3 py-1 text-sm" onClick={validate}>
            Validate
          </button>
          <button type="button" className="rounded bg-white px-3 py-1 text-sm text-black" onClick={save}>
            Save version
          </button>
          <button type="button" className="rounded border border-zinc-600 px-3 py-1 text-sm" onClick={queueRender}>
            Queue render
          </button>
        </div>
        {message && <p className="mt-2 text-sm text-zinc-300">{message}</p>}
      </div>
      <div className="space-y-3 text-sm">
        <div className="rounded border border-zinc-800 p-3">
          <p className="font-medium">Validation</p>
          {validation ? (
            <ul className="mt-2 space-y-1 text-xs">
              {validation.errors.map((e, i) => (
                <li key={i} className="text-red-400">
                  {e.path}: {e.message}
                </li>
              ))}
              {validation.warnings.map((e, i) => (
                <li key={i} className="text-amber-400">
                  {e.path}: {e.message}
                </li>
              ))}
              {validation.isValid && validation.errors.length === 0 && (
                <li className="text-emerald-400">Valid</li>
              )}
            </ul>
          ) : (
            <p className="text-zinc-500">Run validate</p>
          )}
        </div>
        <div className="rounded border border-zinc-800 p-3">
          <p className="mb-2 font-medium">Storyboard preview</p>
          <ul className="max-h-64 space-y-1 overflow-auto text-xs text-zinc-400">
            {(preview?.shots as Array<Record<string, unknown>> | undefined)?.map((s) => (
              <li key={String(s.id)}>
                {String(s.id)} {String(s.startSec)}–{String(s.endSec)}s ({String(s.beat)})
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}