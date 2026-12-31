import { actorFromAgentAuth, AGENT_FORBIDDEN_PATHS } from "@/lib/agent-auth";
import { handleRoute, json } from "@/lib/api-helpers";
import { AppError } from "@/lib/errors";
import { authorize, Action, type Actor } from "@/lib/authorize";
import { prisma } from "@/lib/db";

async function guardAgent(req: Request, subpath: string[]): Promise<Extract<Actor, { type: "AGENT" }>> {
  const actor = await actorFromAgentAuth(req.headers.get("authorization"));
  const joined = `/${subpath.join("/")}`;
  for (const denied of AGENT_FORBIDDEN_PATHS) {
    if (joined.includes(denied)) {
      throw new AppError("AGENT_FORBIDDEN", "Agents cannot approve or publish.", 403);
    }
  }
  return actor;
}

export async function GET(req: Request, { params }: { params: Promise<{ path?: string[] }> }) {
  return handleRoute(async () => {
    const { path: subpath = [] } = await params;
    const actor = await guardAgent(req, subpath);
    if (subpath[0] === "me") {
      const key = await prisma.apiKey.findUnique({ where: { id: actor.keyId } });
      return json({ name: key?.name, scopes: key?.scopes, pages: key?.pageIds });
    }
    if (subpath[0] === "pages" && authorize(actor, Action.VIEW)) {
      const pages = await prisma.page.findMany({ where: { status: "ACTIVE" } });
      return json({ items: pages });
    }
    throw new AppError("NOT_FOUND", "Not found", 404);
  });
}

export async function POST(req: Request, { params }: { params: Promise<{ path?: string[] }> }) {
  return handleRoute(async () => {
    const { path: subpath = [] } = await params;
    const actor = await guardAgent(req, subpath);
    if (subpath.join("/") === "videos" && subpath.length === 1) {
      throw new AppError("NOT_FOUND", "Use video code path", 404);
    }
    if (subpath.includes("approve") || subpath.includes("publish-confirmation")) {
      throw new AppError("AGENT_FORBIDDEN", "Agents cannot approve or publish.", 403);
    }
    if (subpath[subpath.length - 1] === "ideas" || subpath.join("/").endsWith("/ideas")) {
      if (!authorize(actor, Action.MANAGE_IDEAS)) throw new AppError("FORBIDDEN", "Forbidden", 403);
      const body = await req.json();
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
      return json({ idea }, 201);
    }
    throw new AppError("NOT_FOUND", "Not found", 404);
  });
}