import { getServerSession } from "next-auth";
import type { Actor } from "./authorize";
import { actorFromUserId } from "./authorize";
import { authOptions } from "./auth-options";

export async function getSessionActor(): Promise<Actor | null> {
  const session = await getServerSession(authOptions);
  const userId = (session?.user as { id?: string } | undefined)?.id;
  if (!userId) return null;
  return actorFromUserId(userId);
}