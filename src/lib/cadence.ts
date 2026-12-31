import type { Page } from "@prisma/client";
import { CadenceMode } from "@prisma/client";

/** Generate planned slot dates from anchor for N weeks. */
export function generateCadenceSlots(page: Page, weeks: number, from: Date = new Date()): Date[] {
  const slots: Date[] = [];
  const end = new Date(from);
  end.setUTCDate(end.getUTCDate() + weeks * 7);

  if (page.cadenceMode === CadenceMode.CUSTOM) return slots;

  if (page.cadenceMode === CadenceMode.EVERY_N_DAYS) {
    const interval = page.cadenceIntervalDays ?? 10;
    let cursor = page.cadenceAnchorDate ? new Date(page.cadenceAnchorDate) : new Date(from);
    while (cursor < from) {
      cursor = new Date(cursor.getTime() + interval * 86400000);
    }
    while (cursor <= end) {
      slots.push(applyPublishTime(cursor, page.defaultPublishTime, page.timezone));
      cursor = new Date(cursor.getTime() + interval * 86400000);
    }
    return slots;
  }

  if (page.cadenceMode === CadenceMode.TIMES_PER_WEEK) {
    const count = page.cadencePerWeek ?? 1;
    const weekdays = page.cadenceWeekdays.length ? page.cadenceWeekdays : [1, 3, 5].slice(0, count);
    let cursor = new Date(from);
    cursor.setUTCHours(0, 0, 0, 0);
    while (cursor <= end) {
      if (weekdays.includes(cursor.getUTCDay())) {
        slots.push(applyPublishTime(cursor, page.defaultPublishTime, page.timezone));
      }
      cursor = new Date(cursor.getTime() + 86400000);
    }
  }
  return slots;
}

function applyPublishTime(day: Date, time: string, _tz: string): Date {
  const [hh, mm] = time.split(":").map(Number);
  const d = new Date(day);
  d.setUTCHours(hh ?? 19, mm ?? 0, 0, 0);
  return d;
}