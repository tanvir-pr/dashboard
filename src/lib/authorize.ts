import { Role, UserStatus, type User } from "@prisma/client";
import { prisma } from "./db";

export type Actor =
  | { type: "USER"; user: User; pageIds?: string[] }
  | { type: "AGENT"; keyId: string; scopes: string[]; pageIds: string[] }
  | { type: "NODE"; nodeId: string }
  | { type: "SYSTEM" }
  | { type: "ANON" };

export const Action = {
  VIEW: "view",
  MANAGE_PAGES: "manage_pages",
  MANAGE_IDEAS: "manage_ideas",
  WRITE_SPECS: "write_specs",
  REQUEST_RENDER: "request_render",
  UPLOAD_RENDER: "upload_render",
  COMMENT: "comment",
  FIRST_CHECK: "first_check",
  APPROVE: "approve",
  REVOKE_APPROVAL: "revoke_approval",
  REJECT: "reject",
  PACKAGING: "packaging",
  PUBLISH_CONFIRM: "publish_confirm",
  MARK_POSTED: "mark_posted",
  MANUAL_KIT: "manual_kit",
  MANAGE_TEAM: "manage_team",
  MANAGE_KEYS: "manage_keys",
  MANAGE_CONNECTIONS: "manage_connections",
  AUDIT: "audit",
  SETTINGS: "settings",
} as const;

export type Action = (typeof Action)[keyof typeof Action];

const AGENT_FORBIDDEN: Set<Action> = new Set([
  Action.APPROVE,
  Action.REVOKE_APPROVAL,
  Action.REJECT,
  Action.PUBLISH_CONFIRM,
  Action.MARK_POSTED,
  Action.MANAGE_TEAM,
  Action.MANAGE_KEYS,
  Action.MANAGE_CONNECTIONS,
  Action.SETTINGS,
]);

export function authorize(actor: Actor, action: Action, opts?: { pageId?: string }): boolean {
  if (actor.type === "ANON") return false;
  if (actor.type === "SYSTEM") {
    return action !== Action.APPROVE && action !== Action.PUBLISH_CONFIRM && action !== Action.MARK_POSTED;
  }
  if (actor.type === "AGENT") {
    if (AGENT_FORBIDDEN.has(action)) return false;
    if (opts?.pageId && actor.pageIds.length > 0 && !actor.pageIds.includes(opts.pageId)) return false;
    return agentScopeAllows(actor, action);
  }
  if (actor.type === "NODE") {
    return action === Action.UPLOAD_RENDER || action === Action.REQUEST_RENDER;
  }
  if (actor.type === "USER") {
    const u = actor.user;
    if (u.status === UserStatus.DISABLED) return false;
    if (opts?.pageId && (u.role === Role.REVIEWER || u.role === Role.VIEWER)) {
      const ids = actor.pageIds ?? [];
      if (ids.length > 0 && !ids.includes(opts.pageId)) return false;
    }
    return userRoleAllows(u, action);
  }
  return false;
}

function agentScopeAllows(actor: Extract<Actor, { type: "AGENT" }>, action: Action): boolean {
  const scopes = new Set(actor.scopes);
  if (action === Action.VIEW) return true;
  if (action === Action.MANAGE_IDEAS) return scopes.has("ideas:write");
  if (action === Action.WRITE_SPECS) return scopes.has("specs:write") || scopes.has("scripts:write");
  if (action === Action.PACKAGING) return scopes.has("packaging:write");
  if (action === Action.REQUEST_RENDER) return scopes.has("renders:request");
  if (action === Action.COMMENT) return scopes.has("comments:write");
  return false;
}

function hasRole(role: Role, allowed: Role[]): boolean {
  return allowed.includes(role);
}

function userRoleAllows(user: User, action: Action): boolean {
  const role = user.role;
  switch (action) {
    case Action.VIEW:
      return true;
    case Action.MANAGE_PAGES:
    case Action.SETTINGS:
    case Action.MANAGE_CONNECTIONS:
      return role === Role.OWNER || role === Role.ADMIN;
    case Action.MANAGE_TEAM:
      return role === Role.OWNER || role === Role.ADMIN;
    case Action.MANAGE_KEYS:
      return role === Role.OWNER;
    case Action.MANAGE_IDEAS:
    case Action.WRITE_SPECS:
    case Action.PACKAGING:
    case Action.REQUEST_RENDER:
    case Action.UPLOAD_RENDER:
    case Action.MARK_POSTED:
    case Action.MANUAL_KIT:
      return hasRole(role, [Role.OWNER, Role.ADMIN, Role.EDITOR]);
    case Action.COMMENT:
    case Action.FIRST_CHECK:
      return hasRole(role, [Role.OWNER, Role.ADMIN, Role.EDITOR, Role.REVIEWER]);
    case Action.APPROVE:
    case Action.REVOKE_APPROVAL:
      if (role === Role.OWNER) return true;
      return role === Role.ADMIN && user.canApprove;
    case Action.PUBLISH_CONFIRM:
      if (role === Role.OWNER) return true;
      return role === Role.ADMIN && user.canPublish;
    case Action.REJECT:
      return role === Role.OWNER || role === Role.ADMIN;
    case Action.AUDIT:
      return role === Role.OWNER || role === Role.ADMIN;
    default:
      return false;
  }
}

export async function actorFromUserId(userId: string): Promise<Actor | null> {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) return null;
  const pages = await prisma.pageMember.findMany({ where: { userId }, select: { pageId: true } });
  return { type: "USER", user, pageIds: pages.map((p) => p.pageId) };
}

export function requireRecentAuth(user: User): boolean {
  if (!user.lastAuthAt) return false;
  return Date.now() - user.lastAuthAt.getTime() < 15 * 60 * 1000;
}