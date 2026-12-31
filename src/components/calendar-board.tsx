"use client";

import { DndContext, PointerSensor, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { useDraggable, useDroppable } from "@dnd-kit/core";
import { useState } from "react";

export type CalendarItem = {
  id: string;
  plannedAt: string;
  pageName: string;
  pageSlug: string;
  videoCode?: string | null;
  videoTitle?: string | null;
  videoStatus?: string | null;
};

function DraggableItem({ item }: { item: CalendarItem }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({ id: item.id });
  const style = transform
    ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)`, opacity: isDragging ? 0.7 : 1 }
    : undefined;
  return (
    <div
      ref={setNodeRef}
      style={style}
      {...listeners}
      {...attributes}
      className="cursor-grab rounded border border-zinc-700 bg-zinc-900 p-2 text-xs"
    >
      <p className="font-medium text-zinc-200">{item.videoTitle ?? "Planned slot"}</p>
      <p className="text-zinc-500">{item.pageName}</p>
      {item.videoCode && <p className="text-zinc-400">{item.videoCode}</p>}
    </div>
  );
}

function DayColumn({ day, items, onDrop }: { day: string; items: CalendarItem[]; onDrop: (id: string, day: string) => void }) {
  const { setNodeRef, isOver } = useDroppable({ id: day });
  return (
    <div
      ref={setNodeRef}
      className={`min-h-32 rounded border p-2 ${isOver ? "border-sky-500 bg-sky-950/30" : "border-zinc-800"}`}
    >
      <p className="mb-2 text-xs font-medium text-zinc-400">{day}</p>
      <div className="space-y-2">
        {items.map((item) => (
          <DraggableItem key={item.id} item={item} />
        ))}
      </div>
      <button
        type="button"
        className="mt-2 text-[10px] text-sky-400"
        onClick={() => items[0] && onDrop(items[0].id, day)}
      >
        Move selected here (keyboard)
      </button>
    </div>
  );
}

export function CalendarBoard({ items: initial }: { items: CalendarItem[] }) {
  const [items, setItems] = useState(initial);
  const [message, setMessage] = useState<string | null>(null);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 8 } }));

  const days = Array.from(new Set(items.map((i) => i.plannedAt.slice(0, 10)))).sort();

  async function moveItem(id: string, newDay: string, oldIso: string) {
    const old = new Date(oldIso);
    const plannedAt = new Date(`${newDay}T${String(old.getUTCHours()).padStart(2, "0")}:${String(old.getUTCMinutes()).padStart(2, "0")}:00.000Z`);
    const res = await fetch(`/api/calendar/items/${id}/move`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ plannedAt: plannedAt.toISOString(), shiftFollowingDays: 0 }),
    });
    const data = await res.json();
    if (!res.ok) {
      setMessage(data.error?.message ?? "Move failed");
      return;
    }
    setItems((prev) =>
      prev.map((p) => (p.id === id ? { ...p, plannedAt: plannedAt.toISOString() } : p)),
    );
    setMessage("Rescheduled (audit logged)");
  }

  function onDragEnd(e: DragEndEvent) {
    const id = String(e.active.id);
    const over = e.over?.id ? String(e.over.id) : null;
    if (!over) return;
    const item = items.find((i) => i.id === id);
    if (!item) return;
    moveItem(id, over, item.plannedAt);
  }

  return (
    <div className="space-y-3">
      <p className="text-xs text-zinc-500">Drag items between days or use Move here on narrow screens.</p>
      <DndContext sensors={sensors} onDragEnd={onDragEnd}>
        <div className="grid gap-3 md:grid-cols-4 lg:grid-cols-7">
          {days.map((day) => (
            <DayColumn
              key={day}
              day={day}
              items={items.filter((i) => i.plannedAt.startsWith(day))}
              onDrop={(id, d) => {
                const item = items.find((x) => x.id === id);
                if (item) moveItem(id, d, item.plannedAt);
              }}
            />
          ))}
        </div>
      </DndContext>
      {message && <p className="text-sm text-zinc-300">{message}</p>}
    </div>
  );
}