import type { Actor } from "./authorize";
import { AppError } from "./errors";

export function requireAgentScope(actor: Extract<Actor, { type: "AGENT" }>, scope: string) {
  if (!new Set(actor.scopes).has(scope)) {
    throw new AppError("FORBIDDEN", "Missing scope", 403);
  }
}