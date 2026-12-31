import { execSync } from "node:child_process";

if (process.env.DATABASE_URL && process.env.CURSOR_APP_ID) {
  execSync("npx prisma db push --skip-generate", { stdio: "inherit" });
  execSync("npx tsx prisma/seed-minimal.ts", { stdio: "inherit" });
}