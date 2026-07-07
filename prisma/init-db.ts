import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const statements = [
  "PRAGMA foreign_keys = OFF",
  "DROP TABLE IF EXISTS DailyPlanItem",
  "DROP TABLE IF EXISTS DailyPlan",
  "DROP TABLE IF EXISTS AiGenerationLog",
  "DROP TABLE IF EXISTS Task",
  "DROP TABLE IF EXISTS Project",
  "DROP TABLE IF EXISTS AutomationSetting",
  "DROP TABLE IF EXISTS AiSetting",
  "PRAGMA foreign_keys = ON",
  `CREATE TABLE Project (
    id TEXT NOT NULL PRIMARY KEY,
    name TEXT NOT NULL,
    type TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'ACTIVE',
    priority TEXT NOT NULL DEFAULT 'P2',
    progress INTEGER NOT NULL DEFAULT 0,
    deadline DATETIME,
    description TEXT,
    currentStage TEXT,
    stagePlan TEXT,
    risk TEXT,
    color TEXT NOT NULL DEFAULT '#2563EB',
    createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME NOT NULL
  )`,
  "CREATE INDEX Project_type_status_idx ON Project(type, status)",
  `CREATE TABLE Task (
    id TEXT NOT NULL PRIMARY KEY,
    projectId TEXT NOT NULL,
    title TEXT NOT NULL,
    type TEXT NOT NULL,
    priority TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'TODO',
    estimatedMinutes INTEGER NOT NULL,
    dueDate DATETIME,
    description TEXT,
    createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME NOT NULL,
    CONSTRAINT Task_projectId_fkey FOREIGN KEY (projectId) REFERENCES Project(id) ON DELETE CASCADE ON UPDATE CASCADE
  )`,
  "CREATE INDEX Task_projectId_idx ON Task(projectId)",
  "CREATE INDEX Task_priority_status_idx ON Task(priority, status)",
  `CREATE TABLE DailyPlan (
    id TEXT NOT NULL PRIMARY KEY,
    date TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'DRAFT',
    summary TEXT,
    aiRationale TEXT,
    reviewNotes TEXT,
    reviewNewSituation TEXT,
    reviewSummary TEXT,
    workReviewSummary TEXT,
    studyReviewSummary TEXT,
    tomorrowSuggestion TEXT,
    reviewedAt DATETIME,
    createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME NOT NULL
  )`,
  "CREATE UNIQUE INDEX DailyPlan_date_key ON DailyPlan(date)",
  `CREATE TABLE DailyPlanItem (
    id TEXT NOT NULL PRIMARY KEY,
    dailyPlanId TEXT NOT NULL,
    taskId TEXT NOT NULL,
    startTime TEXT NOT NULL,
    endTime TEXT NOT NULL,
    source TEXT NOT NULL DEFAULT 'AI',
    note TEXT,
    reviewStatus TEXT,
    actualMinutes INTEGER,
    completionNote TEXT,
    newSituation TEXT,
    sortOrder INTEGER NOT NULL DEFAULT 0,
    createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME NOT NULL,
    CONSTRAINT DailyPlanItem_dailyPlanId_fkey FOREIGN KEY (dailyPlanId) REFERENCES DailyPlan(id) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT DailyPlanItem_taskId_fkey FOREIGN KEY (taskId) REFERENCES Task(id) ON DELETE CASCADE ON UPDATE CASCADE
  )`,
  "CREATE INDEX DailyPlanItem_dailyPlanId_sortOrder_idx ON DailyPlanItem(dailyPlanId, sortOrder)",
  "CREATE INDEX DailyPlanItem_taskId_idx ON DailyPlanItem(taskId)",
  `CREATE TABLE AiGenerationLog (
    id TEXT NOT NULL PRIMARY KEY,
    kind TEXT NOT NULL,
    model TEXT NOT NULL,
    inputJson TEXT NOT NULL,
    outputJson TEXT NOT NULL,
    createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE AutomationSetting (
    id TEXT NOT NULL PRIMARY KEY,
    singletonKey TEXT NOT NULL DEFAULT 'default',
    morningGenerateTime TEXT NOT NULL DEFAULT '09:00',
    eveningReviewTime TEXT NOT NULL DEFAULT '21:00',
    aiAutoGenerate BOOLEAN NOT NULL DEFAULT true,
    requireConfirmation BOOLEAN NOT NULL DEFAULT true,
    robotEnabled BOOLEAN NOT NULL DEFAULT false,
    robotProvider TEXT NOT NULL DEFAULT 'FEISHU',
    robotTargetName TEXT,
    robotWebhookUrl TEXT,
    robotSecret TEXT,
    robotMentionAll BOOLEAN NOT NULL DEFAULT false,
    morningReminderEnabled BOOLEAN NOT NULL DEFAULT true,
    eveningReminderEnabled BOOLEAN NOT NULL DEFAULT true,
    sendDailyTodo BOOLEAN NOT NULL DEFAULT true,
    sendDailyReview BOOLEAN NOT NULL DEFAULT true,
    sendWorkReport BOOLEAN NOT NULL DEFAULT false,
    customMessageTemplate TEXT,
    createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME NOT NULL
  )`,
  "CREATE UNIQUE INDEX AutomationSetting_singletonKey_key ON AutomationSetting(singletonKey)",
  `CREATE TABLE AiSetting (
    id TEXT NOT NULL PRIMARY KEY,
    singletonKey TEXT NOT NULL DEFAULT 'default',
    enabled BOOLEAN NOT NULL DEFAULT false,
    providerName TEXT NOT NULL DEFAULT 'OpenAI Compatible',
    baseUrl TEXT NOT NULL DEFAULT 'https://api.openai.com/v1',
    apiKey TEXT,
    model TEXT NOT NULL DEFAULT 'gpt-4o-mini',
    temperature REAL NOT NULL DEFAULT 0.2,
    skillMode TEXT NOT NULL DEFAULT 'project-driven-planner',
    skillPrompt TEXT,
    projectPrompt TEXT NOT NULL,
    dailyPlanPrompt TEXT NOT NULL,
    createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME NOT NULL
  )`,
  "CREATE UNIQUE INDEX AiSetting_singletonKey_key ON AiSetting(singletonKey)"
];

async function main() {
  for (const statement of statements) {
    await prisma.$executeRawUnsafe(statement);
  }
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
