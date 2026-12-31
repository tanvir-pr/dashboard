import { getSessionActor } from "./session-actor";
import { authorize, Action, type Actor } from "./authorize";
import { AppError } from "./errors";

export async function requireActor(): Promise<Actor> {
  const actor = await getSessionActor();
  if (!actor || actor.type !== "USER") {
    throw new AppError("UNAUTHENTICATED", "Login required", 401);
  }
  return actor;
}

export async function requireAction(action: Action, pageId?: string): Promise<Actor> {
  const actor = await requireActor();
  if (!authorize(actor, action, pageId ? { pageId } : undefined)) {
    throw new AppError("FORBIDDEN", "Not allowed", 403);
  }
  return actor;
}