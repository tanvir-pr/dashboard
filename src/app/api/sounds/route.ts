import { LicenseType } from "@prisma/client";
import { handleRoute, json } from "@/lib/api-helpers";
import { requireAction } from "@/lib/api-auth";
import { Action } from "@/lib/authorize";
import { prisma } from "@/lib/db";
import { AppError } from "@/lib/errors";

export async function GET() {
  return handleRoute(async () => {
    await requireAction(Action.VIEW);
    return json({ items: await prisma.sound.findMany({ include: { license: true } }) });
  });
}

export async function POST(req: Request) {
  return handleRoute(async () => {
    await requireAction(Action.PACKAGING);
    const body = await req.json();
    if (!body.license?.type || body.license.type === LicenseType.UNKNOWN) {
      throw new AppError("VALIDATION", "Sound cannot be saved without a valid license", 400);
    }
    const license = await prisma.license.create({
      data: {
        type: body.license.type as LicenseType,
        sourceUrl: body.license.sourceUrl,
        author: body.license.author,
        notes: body.license.notes,
      },
    });
    const sound = await prisma.sound.create({
      data: {
        key: body.key,
        name: body.name,
        type: body.type,
        storageKey: body.storageKey ?? `sounds/${body.key}`,
        licenseId: license.id,
      },
    });
    return json({ sound }, 201);
  });
}