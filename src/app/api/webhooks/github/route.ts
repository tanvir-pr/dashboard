import { prisma } from "@/lib/db";
import { verifyGithubSignature, syncFromGithub } from "@/server/github/sync";

export async function POST(req: Request) {
  const secret = process.env.GITHUB_WEBHOOK_SECRET;
  const payload = await req.text();
  const sig = req.headers.get("x-hub-signature-256");
  const delivery = req.headers.get("x-github-delivery");
  if (!secret) {
    return new Response(JSON.stringify({ error: "Webhook not configured" }), { status: 501 });
  }
  if (!verifyGithubSignature(payload, sig, secret)) {
    return new Response(JSON.stringify({ error: "Invalid signature" }), { status: 401 });
  }
  if (!delivery) {
    return new Response(JSON.stringify({ error: "Missing delivery id" }), { status: 400 });
  }
  const dup = await prisma.webhookDelivery.findUnique({ where: { deliveryId: delivery } });
  if (dup) return new Response(JSON.stringify({ ok: true, deduped: true }), { status: 200 });
  await prisma.webhookDelivery.create({
    data: { provider: "github", deliveryId: delivery, event: "push", status: "processing" },
  });
  await syncFromGithub({ reason: "webhook" });
  await prisma.webhookDelivery.update({
    where: { deliveryId: delivery },
    data: { processedAt: new Date(), status: "ok" },
  });
  return new Response(JSON.stringify({ ok: true }), { status: 200 });
}