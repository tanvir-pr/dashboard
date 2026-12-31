/**
 * Idempotent production seed: schema support data only (no demo videos or fake metrics).
 */
import { prisma } from "../src/lib/db";

async function main() {
  await prisma.setting.upsert({
    where: { key: "org.initialized" },
    create: { key: "org.initialized", value: { version: 1 } },
    update: {},
  });
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });