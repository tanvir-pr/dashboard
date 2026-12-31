import { actorFromAgentAuth, AGENT_FORBIDDEN_PATHS } from "@/lib/agent-auth";
import { handleRoute, json } from "@/lib/api-helpers";
import { AppError } from "@/lib/errors";
import { handleAgentRequest } from "@/lib/agent-router";
import { prisma } from "@/lib/db";

async function guardAgent(req: Request, subpath: string[]) {
  const actor = await actorFromAgentAuth(req.headers.get("authorization"));
  const joined = `/${subpath.join("/")}`;
  for (const denied of AGENT_FORBIDDEN_PATHS) {
    if (joined.includes(denied)) {
      throw new AppError("AGENT_FORBIDDEN", "Agents cannot approve or publish.", 403);
    }
  }
  return actor;
}

async function dispatch(req: Request, subpath: string[]) {
  const actor = await guardAgent(req, subpath);
  if (subpath[0] === "me" && subpath.length === 1) {
    const key = await prisma.apiKey.findUnique({ where: { id: actor.keyId } });
    return json({ name: key?.name, scopes: key?.scopes, pages: key?.pageIds });
  }
  const result = await handleAgentRequest(actor, req.method, subpath, req);
  return json(result);
}

export async function GET(req: Request, ctx: { params: Promise<{ path?: string[] }> }) {
  const { path = [] } = await ctx.params;
  return handleRoute(() => dispatch(req, path));
}

export async function POST(req: Request, ctx: { params: Promise<{ path?: string[] }> }) {
  const { path = [] } = await ctx.params;
  return handleRoute(() => dispatch(req, path));
}

export async function PATCH(req: Request, ctx: { params: Promise<{ path?: string[] }> }) {
  const { path = [] } = await ctx.params;
  return handleRoute(() => dispatch(req, path));
}

export async function PUT(req: Request, ctx: { params: Promise<{ path?: string[] }> }) {
  const { path = [] } = await ctx.params;
  return handleRoute(() => dispatch(req, path));
}