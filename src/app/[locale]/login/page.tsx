import { Suspense } from "react";
import { redirect } from "next/navigation";
import { LoginForm } from "./login-form";
import { headers } from "next/headers";
import { userFromCursorIdentityHeaders } from "@/lib/cursor-session";
import { isHostedHostname } from "@/lib/hosted";

export default async function LoginPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const user = await userFromCursorIdentityHeaders();
  if (user) redirect(`/${locale}/overview`);

  const host = (await headers()).get("host") ?? "";
  if (isHostedHostname(host)) {
    return (
      <div className="mx-auto max-w-md px-4 py-16 text-center text-sm text-zinc-400">
        <p>This app uses your Cursor sign-in. Open it from Grok Build while signed in as the app owner.</p>
      </div>
    );
  }

  return (
    <Suspense fallback={<div className="p-8 text-center text-zinc-500">Loading…</div>}>
      <LoginForm />
    </Suspense>
  );
}