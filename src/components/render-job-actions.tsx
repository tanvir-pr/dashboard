"use client";

export function RenderJobActions({ jobId, status }: { jobId: string; status: string }) {
  async function retry() {
    await fetch(`/api/render-jobs/${jobId}/retry`, { method: "POST" });
    window.location.reload();
  }
  async function cancel() {
    await fetch(`/api/render-jobs/${jobId}/cancel`, { method: "POST" });
    window.location.reload();
  }
  return (
    <div className="flex gap-2 text-xs">
      {(status === "FAILED" || status === "TIMED_OUT") && (
        <button type="button" className="text-sky-400" onClick={retry}>
          Retry
        </button>
      )}
      {status === "QUEUED" && (
        <button type="button" className="text-amber-400" onClick={cancel}>
          Cancel
        </button>
      )}
    </div>
  );
}