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
  await addMissingColumns("AutomationSetting", {
    robotEnabled: "BOOLEAN NOT NULL DEFAULT false",
    robotProvider: "TEXT NOT NULL DEFAULT 'FEISHU'",
    robotTargetName: "TEXT",
    robotWebhookUrl: "TEXT",
    robotSecret: "TEXT",
    robotMentionAll: "BOOLEAN NOT NULL DEFAULT false",
    morningReminderEnabled: "BOOLEAN NOT NULL DEFAULT true",
    eveningReminderEnabled: "BOOLEAN NOT NULL DEFAULT true",
    missedDailyTodoAutoGenerateEnabled: "BOOLEAN NOT NULL DEFAULT true",
    missedDailyTodoDelayMinutes: "INTEGER NOT NULL DEFAULT 30",
    sendDailyTodo: "BOOLEAN NOT NULL DEFAULT true",
    sendDailyReview: "BOOLEAN NOT NULL DEFAULT true",
    sendWorkReport: "BOOLEAN NOT NULL DEFAULT false",
    customMessageTemplate: "TEXT"
  });

  console.log("Automation settings schema is ready");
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
