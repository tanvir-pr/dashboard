"use client";

export function GenerateSlotsForm({ pages }: { pages: { id: string; name: string }[] }) {
  return (
    <div className="mt-4 flex items-center gap-2 text-sm">
      <label>
        Generate cadence slots
        <select id="page-select" className="ml-2 rounded border border-zinc-700 bg-zinc-900 px-2 py-1">
          {pages.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </label>
      <button
        type="button"
        className="rounded bg-white px-3 py-1 text-black"
        onClick={async () => {
          const sel = document.getElementById("page-select") as HTMLSelectElement;
          await fetch(`/api/pages/${sel.value}/generate-slots`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ weeks: 8 }),
          });
          window.location.href = "../calendar";
        }}
      >
        Generate 8 weeks
      </button>
    </div>
  );
}