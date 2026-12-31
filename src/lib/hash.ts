import { createHash } from "crypto";
import { createReadStream } from "fs";
import { Readable } from "stream";

export function sha256Hex(buffer: Buffer | string): string {
  const hash = createHash("sha256");
  hash.update(buffer);
  return hash.digest("hex");
}

export function sha256CanonicalJson(value: unknown): string {
  return sha256Hex(Buffer.from(canonicalJson(value), "utf8"));
}

function canonicalJson(value: unknown): string {
  return JSON.stringify(sortKeys(value));
}

function sortKeys(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sortKeys);
  if (value && typeof value === "object") {
    const obj = value as Record<string, unknown>;
    return Object.keys(obj)
      .sort()
      .reduce<Record<string, unknown>>((acc, key) => {
        acc[key] = sortKeys(obj[key]);
        return acc;
      }, {});
  }
  return value;
}

export async function sha256Stream(readable: Readable): Promise<string> {
  return new Promise((resolve, reject) => {
    const hash = createHash("sha256");
    readable.on("data", (chunk) => hash.update(chunk));
    readable.on("end", () => resolve(hash.digest("hex")));
    readable.on("error", reject);
  });
}

export async function sha256File(path: string): Promise<string> {
  return sha256Stream(createReadStream(path));
}