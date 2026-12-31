import { ensureDatabase } from "./ensure-database";

export async function withDatabase<T>(fallback: T, fn: () => Promise<T>): Promise<T> {
  try {
    await ensureDatabase();
    return await fn();
  } catch (error) {
    console.error("[withDatabase]", error);
    return fallback;
  }
}