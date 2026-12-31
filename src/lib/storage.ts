import { createHmac, timingSafeEqual } from "crypto";
import { mkdir, readFile, writeFile, stat } from "fs/promises";
import path from "path";

const LOCAL_PATH = process.env.STORAGE_LOCAL_PATH ?? "./storage";
const SIGN_SECRET = process.env.AUTH_SECRET ?? "storage-sign";

export async function putObject(key: string, data: Buffer): Promise<void> {
  const full = path.join(LOCAL_PATH, key);
  await mkdir(path.dirname(full), { recursive: true });
  await writeFile(full, data);
}

export async function getObjectBuffer(key: string): Promise<Buffer> {
  const full = path.join(LOCAL_PATH, key);
  return readFile(full);
}

export async function objectExists(key: string): Promise<boolean> {
  try {
    await stat(path.join(LOCAL_PATH, key));
    return true;
  } catch {
    return false;
  }
}

/** Short-lived signed URL for local storage (Phase 1). */
export function signedUrl(key: string, ttlSec = 300): string {
  const exp = Math.floor(Date.now() / 1000) + ttlSec;
  const payload = `${key}:${exp}`;
  const sig = createHmac("sha256", SIGN_SECRET).update(payload).digest("hex");
  const base = process.env.APP_URL ?? "http://localhost:3000";
  return `${base}/api/media/${encodeURIComponent(key)}?exp=${exp}&sig=${sig}`;
}

export function verifySignedUrl(key: string, exp: string, sig: string): boolean {
  const expNum = Number(exp);
  if (!expNum || expNum < Math.floor(Date.now() / 1000)) return false;
  const payload = `${key}:${expNum}`;
  const expected = createHmac("sha256", SIGN_SECRET).update(payload).digest("hex");
  try {
    return timingSafeEqual(Buffer.from(expected), Buffer.from(sig));
  } catch {
    return false;
  }
}