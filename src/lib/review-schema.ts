import { prisma } from "@/lib/prisma";

type TableColumn = {
  name: string;
};

let schemaReady: Promise<void> | null = null;

async function getColumnNames(tableName: string) {
  const columns = await prisma.$queryRawUnsafe<TableColumn[]>(`PRAGMA table_info(${tableName})`);
  return new Set(columns.map((column) => column.name));
}

async function addMissingColumns(tableName: string, columns: Record<string, string>) {
  const existingColumns = await getColumnNames(tableName);

  for (const [name, definition] of Object.entries(columns)) {
    if (existingColumns.has(name)) continue;
    await prisma.$executeRawUnsafe(`ALTER TABLE ${tableName} ADD COLUMN ${name} ${definition}`);
  }
}

async function upgradeDailyReviewSchema() {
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
}

export async function ensureDailyReviewSchema() {
  schemaReady ??= upgradeDailyReviewSchema();
  return schemaReady;
}
