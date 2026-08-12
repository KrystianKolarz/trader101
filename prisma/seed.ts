import "dotenv/config";
import { runFullSync } from "../src/lib/sec/ingest";
import { prisma } from "../src/lib/db";

async function main() {
  console.log("=== Shorly Insider — SEC Form 4 sync ===");
  const result = await runFullSync({ perCompany: 15 });
  const txCount = await prisma.transaction.count();
  const insiderCount = await prisma.insider.count();
  const filingCount = await prisma.filing.count();
  console.log("Done:", result);
  console.log({ txCount, insiderCount, filingCount });
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
