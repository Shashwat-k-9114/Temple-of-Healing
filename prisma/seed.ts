import techniques from "../content/generated/techniques.json" with { type: "json" };
import importReport from "../content/generated/import-report.json" with { type: "json" };
import { CATEGORY_EXPECTED_COUNTS } from "../content/schema/technique";
import { applyTechniqueImport } from "../src/lib/content/apply-import";
import { prisma } from "../src/lib/prisma";

async function main() {
  if (importReport.status !== "PASSED") {
    console.error(
      'Refusing to seed: content/generated/import-report.json status is not "PASSED". Run "npm run content:ingest" and fix the reported errors first.'
    );
    process.exit(1);
  }

  console.log(`Seeding ${techniques.length} techniques...`);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { count } = await applyTechniqueImport(techniques as any, importReport as any);

  const counts = await prisma.technique.groupBy({ by: ["category"], _count: true });
  console.log(`Seeded ${count} techniques. Category counts:`, counts);
  console.log(`Expected: ${JSON.stringify(CATEGORY_EXPECTED_COUNTS)}`);
  console.log("Done.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
