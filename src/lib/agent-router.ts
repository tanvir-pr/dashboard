import { prisma } from "./db";
import { authorize, Action, type Actor } from "./authorize";
import { AppError } from "./errors";
import { createSpecVersion } from "@/server/services/spec-service";
import { createBeatSheet } from "@/server/services/beat-sheet-service";
import { queueRenderJob } from "@/server/services/render-service";
import { transitionVideo } from "@/server/services/video-transition";
import { getCalendarItems, proposeCalendarMove } from "@/server/services/calendar-service";
import { findDuplicateWarning } from "./ideas-duplicate";
import { requireAgentScope } from "./agent-scopes";
import { ActorType, VideoStatus, IdeaStatus } from "@prisma/client";

export async function handleAgentRequest(
  actor: Extract<Actor, { type: "AGENT" }>,
  method: string,
  path: string[],
  req: Request,
) {
  const joined = path.join("/");

  if (method === "GET" && joined === "pages") {
    requireAgentScope(actor, "pages:read");
    const pages = await prisma.page.findMany({ where: { status: "ACTIVE" } });
    return { items: pages };
  }

  if (method === "GET" && joined.startsWith("calendar")) {
    requireAgentScope(actor, "calendar:read");
    const url = new URL(req.url);
    const from = new Date(url.searchParams.get("from") ?? Date.now());
    const to = new Date(url.searchParams.get("to") ?? Date.now() + 86400000 * 30);
    return { items: await getCalendarItems(from, to) };
  }

  if (method === "POST" && joined === "calendar/proposals") {
    requireAgentScope(actor, "calendar:propose");
    const body = await req.json();
    const proposal = await proposeCalendarMove({
      agentKeyId: actor.keyId,
      slotId: body.slotId,
      proposedAt: body.proposedAt,
      note: body.note,
    });
    return { proposal };
  }

  if (method === "GET" && joined === "ideas") {
    requireAgentScope(actor, "ideas:read");
    return { items: await prisma.idea.findMany({ take: 200, orderBy: { updatedAt: "desc" } }) };
  }

  if (method === "POST" && joined === "ideas") {
    if (!authorize(actor, Action.MANAGE_IDEAS)) throw new AppError("FORBIDDEN", "Forbidden", 403);
    const body = await req.json();
    const duplicateWarning = await findDuplicateWarning(body.title, body.summary ?? "");
    const idea = await prisma.idea.create({
      data: {
        title: body.title,
        titleBn: body.titleBn,
        summary: body.summary ?? "",
        source: body.source ?? "agent",
        createdByType: "AGENT",
        createdById: actor.keyId,
      },
    });
    return { idea, duplicateWarning };
  }

  if (method === "PATCH" && path[0] === "ideas" && path.length === 2) {
    if (!authorize(actor, Action.MANAGE_IDEAS)) throw new AppError("FORBIDDEN", "Forbidden", 403);
    const body = await req.json();
    const data: Record<string, unknown> = {};
    if (body.title !== undefined) data.title = body.title;
    if (body.titleBn !== undefined) data.titleBn = body.titleBn;
    if (body.summary !== undefined) data.summary = body.summary;
    if (body.status !== undefined) {
      if (!Object.values(IdeaStatus).includes(body.status)) {
        throw new AppError("BAD_REQUEST", "Invalid status", 400);
      }
      data.status = body.status;
    }
    const idea = await prisma.idea.update({ where: { id: path[1] }, data });
    return { idea };
  }

  if (method === "GET" && joined === "videos") {
    requireAgentScope(actor, "videos:read");
    const url = new URL(req.url);
    const status = url.searchParams.get("status");
    const items = await prisma.video.findMany({
      where: status ? { status: status as VideoStatus } : undefined,
      include: { page: true },
      take: 200,
      orderBy: { updatedAt: "desc" },
    });
    return { items };
  }

  if (method === "GET" && path[0] === "videos" && path.length === 2) {
    requireAgentScope(actor, "videos:read");
    const video = await prisma.video.findUnique({
      where: { code: path[1] },
      include: {
        page: true,
        specs: { orderBy: { version: "desc" }, take: 5 },
        comments: { orderBy: { createdAt: "desc" }, take: 50 },
        packages: true,
      },
    });
    if (!video) throw new AppError("NOT_FOUND", "Not found", 404);
    return { video };
  }

  if (method === "POST" && path[0] === "videos" && path[2] === "beat-sheets") {
    if (!authorize(actor, Action.WRITE_SPECS)) throw new AppError("FORBIDDEN", "Forbidden", 403);
    const sheet = await createBeatSheet({ actor, videoCode: path[1], body: await req.json() });
    return { beatSheet: sheet };
  }

  if (method === "POST" && path[0] === "videos" && path[2] === "specs") {
    if (!authorize(actor, Action.WRITE_SPECS)) throw new AppError("FORBIDDEN", "Forbidden", 403);
    const body = await req.json();
    return createSpecVersion({ actor, videoCode: path[1], content: body.content });
  }

  if (method === "POST" && path[0] === "videos" && path[2] === "status") {
    requireAgentScope(actor, "status:write");
    const body = await req.json();
    return transitionVideo({ actor, videoCode: path[1], to: body.to, reason: body.reason });
  }

  if (method === "POST" && path[0] === "videos" && path[2] === "render-requests") {
    if (!authorize(actor, Action.REQUEST_RENDER)) throw new AppError("FORBIDDEN", "Forbidden", 403);
    const job = await queueRenderJob({ actor, videoCode: path[1] });
    return { job };
  }

  if (method === "PUT" && path[0] === "videos" && path[2] === "packages" && path.length === 4) {
    if (!authorize(actor, Action.PACKAGING)) throw new AppError("FORBIDDEN", "Forbidden", 403);
    const body = await req.json();
    const { upsertPackageDraft } = await import("@/server/services/packaging-service");
    const pkg = await upsertPackageDraft({
      actor,
      videoCode: path[1],
      platform: path[3] as never,
      body,
    });
    return { package: pkg };
  }

  if (method === "POST" && path[0] === "videos" && path[2] === "comments") {
    if (!authorize(actor, Action.COMMENT)) throw new AppError("FORBIDDEN", "Forbidden", 403);
    const body = await req.json();
    const video = await prisma.video.findUnique({ where: { code: path[1] } });
    if (!video) throw new AppError("NOT_FOUND", "Not found", 404);
    const comment = await prisma.comment.create({
      data: {
        videoId: video.id,
        body: body.body,
        timecodeMs: body.timecodeMs,
        authorType: "AGENT",
        authorId: actor.keyId,
      },
    });
    return { comment };
  }

  if (method === "GET" && (joined === "assets" || joined === "sounds")) {
    requireAgentScope(actor, "videos:read");
    if (joined === "assets") return { items: await prisma.asset.findMany({ take: 500 }) };
    return { items: await prisma.sound.findMany({ include: { license: true }, take: 500 }) };
  }

  if (method === "POST" && joined === "assets") {
    if (!new Set(actor.scopes).has("assets:write")) throw new AppError("FORBIDDEN", "Forbidden", 403);
    const body = await req.json();
    if (!body.licenseId) throw new AppError("BAD_REQUEST", "licenseId required", 400);
    const asset = await prisma.asset.create({
      data: {
        key: body.key,
        name: body.name ?? body.key,
        type: body.type ?? "IMAGE",
        licenseId: body.licenseId,
        storageKey: body.storageKey ?? `assets/${body.key}`,
        uploadedByType: ActorType.AGENT,
        uploadedById: actor.keyId,
      },
    });
    return { asset };
  }

  if (method === "POST" && joined === "sounds") {
    if (!new Set(actor.scopes).has("assets:write")) throw new AppError("FORBIDDEN", "Forbidden", 403);
    const body = await req.json();
    if (!body.licenseId) throw new AppError("BAD_REQUEST", "licenseId required", 400);
    const sound = await prisma.sound.create({
      data: {
        key: body.key,
        name: body.name ?? body.key,
        type: body.type ?? "SFX",
        licenseId: body.licenseId,
        storageKey: body.storageKey ?? `sounds/${body.key}`,
      },
    });
    return { sound };
  }

  if (method === "GET" && joined === "changes") {
    requireAgentScope(actor, "videos:read");
    const url = new URL(req.url);
    const since = new Date(url.searchParams.get("since") ?? Date.now() - 86400000);
    const changes = await prisma.statusChange.findMany({
      where: { createdAt: { gte: since } },
      orderBy: { createdAt: "desc" },
      take: 100,
    });
    return { items: changes };
  }

  if (method === "GET" && joined.startsWith("analytics/weekly")) {
    requireAgentScope(actor, "analytics:read");
    return { summary: null, message: "No data synced yet" };
  }

  throw new AppError("NOT_FOUND", "Not found", 404);
}