import { LicenseType } from "@prisma/client";
import { handleRoute, json } from "@/lib/api-helpers";
import { requireAction } from "@/lib/api-auth";
import { Action } from "@/lib/authorize";
import { prisma } from "@/lib/db";
import { AppError } from "@/lib/errors";

export async function GET() {
  return handleRoute(async () => {
    await requireAction(Action.VIEW);
    return json({ items: await prisma.asset.findMany({ include: { license: true } }) });
  });
}

export async function POST(req: Request) {
  return handleRoute(async () => {
    await requireAction(Action.PACKAGING);
    const body = await req.json();
    if (!body.license?.type) throw new AppError("VALIDATION", "License required", 400);
    const license = await prisma.license.create({
      data: {
        type: body.license.type as LicenseType,
        sourceUrl: body.license.sourceUrl,
        author: body.license.author,
        notes: body.license.notes,
      },
    });
    const asset = await prisma.asset.create({
      data: {
        key: body.key,
        name: body.name,
        type: body.type,
        storageKey: body.storageKey ?? `assets/${body.key}`,
        licenseId: license.id,
        uploadedByType: "USER",
      },
    });
    return json({ asset }, 201);
  });
}