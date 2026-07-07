import { PrismaClient } from "@prisma/client";

type TableColumn = {
  name: string;
};

const prisma = new PrismaClient();

async function getColumnNames(tableName: string) {
  const columns = await prisma.$queryRawUnsafe<TableColumn[]>(`PRAGMA table_info(${tableName})`);
  return new Set(columns.map((column) => column.name));
}

async function addMissingColumns(tableName: string, columns: Record<string, string>) {
  const existingColumns = await getColumnNames(tableName);

  for (const [name, definition] of Object.entries(columns)) {
    if (existingColumns.has(name)) continue;
    await prisma.$executeRawUnsafe(`ALTER TABLE ${tableName} ADD COLUMN ${name} ${definition}`);
    console.log(`Added ${tableName}.${name}`);
  }
}

async function main() {
  await addMissingColumns("DailyPlan", {
    reviewNotes: "TEXT",
    reviewNewSituation: "TEXT",
    reviewSummary: "TEXT",
    workReviewSummary: "TEXT",
    studyReviewSummary: "TEXT",
    tomorrowSuggestion: "TEXT",
    reviewedAt: "DATETIME"
  });

  await addMissingColumns("DailyPlanItem", {
    reviewStatus: "TEXT",
    actualMinutes: "INTEGER",
    completionNote: "TEXT",
    newSituation: "TEXT"
  });

  console.log("Daily review schema is ready");
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
