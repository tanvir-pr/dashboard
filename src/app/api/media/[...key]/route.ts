import { getObjectBuffer, resolveStorageKey, verifySignedUrl } from "@/lib/storage";
export async function GET(req: Request, { params }: { params: Promise<{ key: string[] }> }) {
  const { key: parts } = await params;
  let key: string;
  try {
    key = resolveStorageKey(decodeURIComponent(parts.join("/")));
  } catch {
    return new Response(JSON.stringify({ error: { code: "BAD_REQUEST", message: "Invalid key" } }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }
  const url = new URL(req.url);
  const exp = url.searchParams.get("exp") ?? "";
  const sig = url.searchParams.get("sig") ?? "";
  if (!verifySignedUrl(key, exp, sig)) {
    return new Response(JSON.stringify({ error: { code: "UNAUTHORIZED", message: "Invalid or expired URL" } }), {
      status: 401,
      headers: { "Content-Type": "application/json" },
    });
  }
  try {
    const buf = await getObjectBuffer(key);
    const contentType = key.endsWith(".mp4") ? "video/mp4" : "application/octet-stream";
    return new Response(new Uint8Array(buf), {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "private, max-age=60",
      },
    });
  } catch {
    return new Response(JSON.stringify({ error: { code: "NOT_FOUND", message: "Not found" } }), { status: 404 });
  }
}