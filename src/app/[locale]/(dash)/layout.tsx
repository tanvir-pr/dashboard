import { headers } from "next/headers";
import { DashboardShell } from "@/components/dashboard-shell";
import { AccessRequired } from "@/components/access-required";
import { getSessionActor } from "@/lib/session-actor";
import { isHostedHostname } from "@/lib/hosted";
import { getIdentity } from "../../../../cursor/identity";

/** Dashboard pages require Postgres at request time (no SSG during deploy build). */
export const dynamic = "force-dynamic";

export default async function DashLayout({ children }: { children: React.ReactNode }) {
  const h = await headers();
  const host = h.get("host") ?? "";
  if (isHostedHostname(host)) {
    const actor = await getSessionActor();
    if (!actor) {
      const identity = await getIdentity(h);
      const reason = identity.verified ? "user_provision_failed" : identity.reason;
      return <AccessRequired reason={reason} />;
    }
  }
  return <DashboardShell>{children}</DashboardShell>;
}