"use client";

import { signIn } from "next-auth/react";
import { useTranslations, useLocale } from "next-intl";
import { useSearchParams } from "next/navigation";
import { useState } from "react";

export function LoginForm() {
  const t = useTranslations("app");
  const locale = useLocale();
  const params = useSearchParams();
  const error = params.get("error");
  const callbackUrl = params.get("callbackUrl") ?? `/${locale}/overview`;
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-4 px-4">
      <h1 className="text-2xl font-semibold">{t("login")}</h1>
      {error === "NotInvited" && <p className="text-amber-400">{t("notInvited")}</p>}
      <label className="flex flex-col gap-1 text-sm">
        {t("email")}
        <input
          className="rounded border border-zinc-700 bg-zinc-900 px-3 py-2"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </label>
      {process.env.NODE_ENV === "development" && process.env.NEXT_PUBLIC_ALLOW_DEV_CREDENTIALS === "true" && (
        <label className="flex flex-col gap-1 text-sm">
          {t("password")}
          <input
            className="rounded border border-zinc-700 bg-zinc-900 px-3 py-2"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
      )}
      <button
        type="button"
        className="rounded bg-white px-4 py-2 text-sm font-medium text-black"
        onClick={() => signIn("dev-credentials", { email, password, callbackUrl, redirect: true })}
      >
        {t("login")}
      </button>
      <button
        type="button"
        className="rounded border border-zinc-600 px-4 py-2 text-sm"
        onClick={() => signIn("email", { email, callbackUrl })}
      >
        Send magic link
      </button>
    </div>
  );
}