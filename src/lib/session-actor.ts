import { getServerSession } from "next-auth";
import { ensureDatabase } from "./ensure-database";
import type { Actor } from "./authorize";
import { actorFromUserId } from "./authorize";
import { authOptions } from "./auth-options";
import { userFromCursorIdentityHeaders } from "./cursor-session";

export async function getSessionActor(): Promise<Actor | null> {
  try {
    await ensureDatabase();
  } catch {
    // API routes may still fail closed without an actor.
  }
  const cursorUser = await userFromCursorIdentityHeaders();
  if (cursorUser) {
    return actorFromUserId(cursorUser.id);
  }

  const session = await getServerSession(authOptions);
  const userId = (session?.user as { id?: string } | undefined)?.id;
  if (!userId) return null;
  return actorFromUserId(userId);
}