import { handleRoute, json } from "@/lib/api-helpers";
import { requireAction } from "@/lib/api-auth";
import { Action } from "@/lib/authorize";
import { syncFromGithub } from "@/server/github/sync";

export async function POST() {
  return handleRoute(async () => {
    await requireAction(Action.MANAGE_CONNECTIONS);
    const result = await syncFromGithub({ reason: "manual" });
    return json(result);
  });
}