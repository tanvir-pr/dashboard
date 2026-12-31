import { createHmac, timingSafeEqual } from "crypto";
import { mkdir, readFile, writeFile, stat } from "fs/promises";
import path from "path";

const LOCAL_PATH = path.resolve(process.env.STORAGE_LOCAL_PATH ?? "./storage");

function signingSecret(): string {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 16) {
    throw new Error("AUTH_SECRET must be set (min 16 characters) for storage signing");
  }
  return secret;
}

/** Reject keys that escape the storage root (path traversal). */
export function resolveStorageKey(key: string): string {
  const normalized = key.replace(/\\/g, "/").replace(/^\/+/, "");
  if (!normalized || normalized.includes("..") || normalized.includes("\0")) {
    throw new Error("Invalid storage key");
  }
  const full = path.resolve(LOCAL_PATH, normalized);
  const root = LOCAL_PATH.endsWith(path.sep) ? LOCAL_PATH : LOCAL_PATH + path.sep;
  if (full !== LOCAL_PATH && !full.startsWith(root)) {
    throw new Error("Invalid storage key");
  }
  return normalized;
}

export async function putObject(key: string, data: Buffer): Promise<void> {
  const safeKey = resolveStorageKey(key);
  const full = path.join(LOCAL_PATH, safeKey);
  await mkdir(path.dirname(full), { recursive: true });
  await writeFile(full, data);
}

export async function getObjectBuffer(key: string): Promise<Buffer> {
  const safeKey = resolveStorageKey(key);
  const full = path.join(LOCAL_PATH, safeKey);
  return readFile(full);
}

export async function objectExists(key: string): Promise<boolean> {
  try {
    const safeKey = resolveStorageKey(key);
    await stat(path.join(LOCAL_PATH, safeKey));
    return true;
  } catch {
    return false;
  }
}

/** Short-lived signed URL for local storage (Phase 1). */
export function signedUrl(key: string, ttlSec = 300): string {
  const safeKey = resolveStorageKey(key);
  const exp = Math.floor(Date.now() / 1000) + ttlSec;
  const payload = `${safeKey}:${exp}`;
  const sig = createHmac("sha256", signingSecret()).update(payload).digest("hex");
  const base = process.env.APP_URL ?? "http://localhost:3000";
  return `${base}/api/media/${encodeURIComponent(safeKey)}?exp=${exp}&sig=${sig}`;
}

export function verifySignedUrl(key: string, exp: string, sig: string): boolean {
  let safeKey: string;
  try {
    safeKey = resolveStorageKey(key);
  } catch {
    return false;
  }
  const expNum = Number(exp);
  if (!expNum || expNum < Math.floor(Date.now() / 1000)) return false;
  let secret: string;
  try {
    secret = signingSecret();
  } catch {
    return false;
  }
  const payload = `${safeKey}:${expNum}`;
  const expected = createHmac("sha256", secret).update(payload).digest("hex");
  try {
    return timingSafeEqual(Buffer.from(expected), Buffer.from(sig));
  } catch {
    return false;
  }
}