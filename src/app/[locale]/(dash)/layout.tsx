import { DashboardShell } from "@/components/dashboard-shell";
import { hostedAccessGate, redirectHostedDeny } from "@/lib/hosted-auth";

/** Dashboard pages require Postgres at request time (no SSG during deploy build). */
export const dynamic = "force-dynamic";

export default async function DashLayout({ children }: { children: React.ReactNode }) {
  const gate = await hostedAccessGate();
  if (gate.status === "deny") {
    await redirectHostedDeny(gate.reason);
  }
  return <DashboardShell>{children}</DashboardShell>;
}