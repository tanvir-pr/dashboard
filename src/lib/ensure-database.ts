let bootstrap: Promise<void> | undefined;

/** Apply Prisma schema to Postgres when DATABASE_URL is set (server-only). */
export async function ensureDatabase(): Promise<void> {
  if (!process.env.DATABASE_URL?.trim()) {
    return;
  }
  bootstrap ??= runBootstrap().catch((error: unknown) => {
    bootstrap = undefined;
    throw error;
  });
  return bootstrap;
}

async function runBootstrap(): Promise<void> {
  const { execSync } = await import("child_process");
  const path = await import("path");
  execSync("npx prisma db push --skip-generate", {
    stdio: "inherit",
    env: process.env,
  });
  const seedScript = path.join(process.cwd(), "prisma/seed-minimal.ts");
  execSync(`npx tsx "${seedScript}"`, { stdio: "inherit", env: process.env });
}