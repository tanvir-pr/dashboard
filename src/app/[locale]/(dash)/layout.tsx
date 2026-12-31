import { DashboardShell } from "@/components/dashboard-shell";

/** Dashboard pages require Postgres at request time (no SSG during deploy build). */
export const dynamic = "force-dynamic";

export default function DashLayout({ children }: { children: React.ReactNode }) {
  return <DashboardShell>{children}</DashboardShell>;
}