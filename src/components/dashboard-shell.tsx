"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations, useLocale } from "next-intl";
import { cn } from "@/lib/utils";

const links = [
  { href: "/overview", key: "overview" },
  { href: "/calendar", key: "calendar" },
  { href: "/ideas", key: "ideas" },
  { href: "/production", key: "production" },
  { href: "/review", key: "review" },
  { href: "/publishing", key: "publishing" },
  { href: "/posted", key: "posted" },
  { href: "/analytics", key: "analytics" },
  { href: "/assets", key: "assets" },
  { href: "/sounds", key: "sounds" },
  { href: "/pages", key: "pages" },
  { href: "/connections", key: "connections" },
  { href: "/team", key: "team" },
  { href: "/audit", key: "audit" },
  { href: "/settings", key: "settings" },
] as const;

export function DashboardShell({ children }: { children: React.ReactNode }) {
  const t = useTranslations("app");
  const locale = useLocale();
  const pathname = usePathname();

  return (
    <div className="flex min-h-screen">
      <aside className="hidden w-56 shrink-0 border-r border-zinc-800 bg-zinc-900/80 p-4 md:block">
        <p className="mb-6 text-sm font-semibold tracking-wide text-zinc-300">{t("title")}</p>
        <nav className="flex flex-col gap-1 text-sm">
          {links.map((l) => {
            const href = `/${locale}${l.href}`;
            const active = pathname.startsWith(href);
            return (
              <Link
                key={l.href}
                href={href}
                className={cn(
                  "rounded-md px-2 py-1.5 hover:bg-zinc-800",
                  active && "bg-zinc-800 font-medium text-white",
                )}
              >
                {t(`nav.${l.key}`)}
              </Link>
            );
          })}
        </nav>
      </aside>
      <div className="flex flex-1 flex-col">
        <header className="flex items-center justify-between border-b border-zinc-800 px-4 py-3">
          <div className="md:hidden text-sm font-medium">{t("title")}</div>
          <div className="flex items-center gap-3 text-sm">
            <LocaleToggle />
          </div>
        </header>
        <main className="flex-1 p-4 md:p-6">{children}</main>
        <nav className="flex border-t border-zinc-800 md:hidden">
          {links.slice(0, 5).map((l) => (
            <Link key={l.href} href={`/${locale}${l.href}`} className="flex-1 py-2 text-center text-xs text-zinc-400">
              {t(`nav.${l.key}`)}
            </Link>
          ))}
        </nav>
      </div>
    </div>
  );
}

function LocaleToggle() {
  const locale = useLocale();
  const pathname = usePathname();
  const other = locale === "en" ? "bn" : "en";
  const swapped = pathname.replace(`/${locale}`, `/${other}`);
  return (
    <Link href={swapped} className="rounded border border-zinc-700 px-2 py-1 hover:bg-zinc-800">
      {locale === "en" ? "বাংলা" : "EN"}
    </Link>
  );
}