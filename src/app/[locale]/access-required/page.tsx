import { AccessRequired } from "@/components/access-required";

export default async function AccessRequiredPage({
  searchParams,
}: {
  searchParams: Promise<{ reason?: string }>;
}) {
  const { reason } = await searchParams;
  return <AccessRequired reason={reason ?? "missing_header"} />;
}