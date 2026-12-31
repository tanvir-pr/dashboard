import { ensureDatabase } from "../src/lib/ensure-database";

const isCli = process.argv[1]?.replace(/\\/g, "/").endsWith("/scripts/ensure-db.ts");
if (isCli) {
  ensureDatabase()
    .then(() => process.exit(0))
    .catch((error) => {
      console.error(error);
      process.exit(1);
    });
}