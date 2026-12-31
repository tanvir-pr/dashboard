import { getSessionActor } from "@/lib/session-actor";
import { handleRoute, json } from "@/lib/api-helpers";
import { AppError } from "@/lib/errors";

export async function GET() {
  return handleRoute(async () => {
    const actor = await getSessionActor();
    if (!actor || actor.type !== "USER") throw new AppError("UNAUTHENTICATED", "Login required", 401);
    const u = actor.user;
    return json({
      id: u.id,
      email: u.email,
      name: u.name,
      role: u.role,
      canApprove: u.role === "OWNER" || u.canApprove,
      canPublish: u.role === "OWNER" || u.canPublish,
      locale: u.locale,
      timezone: u.timezone,
      theme: u.theme,
    });
  });
}