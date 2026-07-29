import {
  DailyPlanStatus,
  PlanSource,
  Prisma,
  ProjectStatus,
  ProjectType,
  TaskPriority,
  TaskStatus,
  TaskType
} from "@prisma/client";
import { PrismaClient as LegacyPrismaClient } from "../src/generated/legacy-client";
import { encryptSecret } from "@/lib/secret-crypto";
import { prisma } from "@/lib/prisma";
import { normalizeEmail } from "@/lib/invitations";

const legacy = new LegacyPrismaClient();
const applyChanges = process.argv.includes("--apply");

async function findAdmin() {
  const adminId = process.env.MIGRATION_ADMIN_USER_ID?.trim();
  const adminEmail = normalizeEmail(process.env.MIGRATION_ADMIN_EMAIL || "");

  const admin = adminId
    ? await prisma.user.findUnique({ where: { id: adminId } })
    : adminEmail
      ? await prisma.user.findUnique({ where: { email: adminEmail } })
      : null;

  if (!admin || admin.role !== "admin") {
    throw new Error("Set MIGRATION_ADMIN_USER_ID or MIGRATION_ADMIN_EMAIL to an existing administrator.");
  }
  return admin;
}

async function readLegacyData() {
  const [projects, tasks, dailyPlans, dailyPlanItems, automationSetting, aiSetting, aiLogs] = await Promise.all([
    legacy.project.findMany({ orderBy: { createdAt: "asc" } }),
    legacy.task.findMany({ orderBy: { createdAt: "asc" } }),
    legacy.dailyPlan.findMany({ orderBy: { createdAt: "asc" } }),
    legacy.dailyPlanItem.findMany({ orderBy: { createdAt: "asc" } }),
    legacy.automationSetting.findFirst(),
    legacy.aiSetting.findFirst(),
    legacy.aiGenerationLog.findMany({ orderBy: { createdAt: "asc" } })
  ]);

  return { projects, tasks, dailyPlans, dailyPlanItems, automationSetting, aiSetting, aiLogs };
}

function summarize(data: Awaited<ReturnType<typeof readLegacyData>>) {
  return {
    projects: data.projects.length,
    tasks: data.tasks.length,
    dailyPlans: data.dailyPlans.length,
    dailyPlanItems: data.dailyPlanItems.length,
    automationSettings: data.automationSetting ? 1 : 0,
    aiSettings: data.aiSetting ? 1 : 0,
    aiGenerationLogs: data.aiLogs.length
  };
}

async function migrate(adminId: string, data: Awaited<ReturnType<typeof readLegacyData>>) {
  await prisma.$transaction(
    async (tx) => {
      for (const project of data.projects) {
        await tx.project.upsert({
          where: { id: project.id },
          update: {
            userId: adminId,
            name: project.name,
            type: project.type as ProjectType,
            status: project.status as ProjectStatus,
            priority: project.priority as TaskPriority,
            progress: project.progress,
            deadline: project.deadline,
            description: project.description,
            currentStage: project.currentStage,
            stagePlan: project.stagePlan,
            risk: project.risk,
            color: project.color,
            createdAt: project.createdAt,
            updatedAt: project.updatedAt
          },
          create: {
            id: project.id,
            userId: adminId,
            name: project.name,
            type: project.type as ProjectType,
            status: project.status as ProjectStatus,
            priority: project.priority as TaskPriority,
            progress: project.progress,
            deadline: project.deadline,
            description: project.description,
            currentStage: project.currentStage,
            stagePlan: project.stagePlan,
            risk: project.risk,
            color: project.color,
            createdAt: project.createdAt,
            updatedAt: project.updatedAt
          }
        });
      }

      for (const task of data.tasks) {
        await tx.task.upsert({
          where: { id: task.id },
          update: {
            userId: adminId,
            projectId: task.projectId,
            title: task.title,
            type: task.type as TaskType,
            priority: task.priority as TaskPriority,
            status: task.status as TaskStatus,
            estimatedMinutes: task.estimatedMinutes,
            dueDate: task.dueDate,
            description: task.description,
            createdAt: task.createdAt,
            updatedAt: task.updatedAt
          },
          create: {
            id: task.id,
            userId: adminId,
            projectId: task.projectId,
            title: task.title,
            type: task.type as TaskType,
            priority: task.priority as TaskPriority,
            status: task.status as TaskStatus,
            estimatedMinutes: task.estimatedMinutes,
            dueDate: task.dueDate,
            description: task.description,
            createdAt: task.createdAt,
            updatedAt: task.updatedAt
          }
        });
      }

      for (const plan of data.dailyPlans) {
        await tx.dailyPlan.upsert({
          where: { id: plan.id },
          update: {
            userId: adminId,
            date: plan.date,
            status: plan.status as DailyPlanStatus,
            summary: plan.summary,
            aiRationale: plan.aiRationale,
            reviewNotes: plan.reviewNotes,
            reviewNewSituation: plan.reviewNewSituation,
            reviewSummary: plan.reviewSummary,
            workReviewSummary: plan.workReviewSummary,
            studyReviewSummary: plan.studyReviewSummary,
            tomorrowSuggestion: plan.tomorrowSuggestion,
            reviewedAt: plan.reviewedAt,
            createdAt: plan.createdAt,
            updatedAt: plan.updatedAt
          },
          create: {
            id: plan.id,
            userId: adminId,
            date: plan.date,
            status: plan.status as DailyPlanStatus,
            summary: plan.summary,
            aiRationale: plan.aiRationale,
            reviewNotes: plan.reviewNotes,
            reviewNewSituation: plan.reviewNewSituation,
            reviewSummary: plan.reviewSummary,
            workReviewSummary: plan.workReviewSummary,
            studyReviewSummary: plan.studyReviewSummary,
            tomorrowSuggestion: plan.tomorrowSuggestion,
            reviewedAt: plan.reviewedAt,
            createdAt: plan.createdAt,
            updatedAt: plan.updatedAt
          }
        });
      }

      for (const item of data.dailyPlanItems) {
        await tx.dailyPlanItem.upsert({
          where: { id: item.id },
          update: {
            userId: adminId,
            dailyPlanId: item.dailyPlanId,
            taskId: item.taskId,
            startTime: item.startTime,
            endTime: item.endTime,
            source: item.source as PlanSource,
            note: item.note,
            reviewStatus: item.reviewStatus as TaskStatus | null,
            actualMinutes: item.actualMinutes,
            completionNote: item.completionNote,
            newSituation: item.newSituation,
            sortOrder: item.sortOrder,
            createdAt: item.createdAt,
            updatedAt: item.updatedAt
          },
          create: {
            id: item.id,
            userId: adminId,
            dailyPlanId: item.dailyPlanId,
            taskId: item.taskId,
            startTime: item.startTime,
            endTime: item.endTime,
            source: item.source as PlanSource,
            note: item.note,
            reviewStatus: item.reviewStatus as TaskStatus | null,
            actualMinutes: item.actualMinutes,
            completionNote: item.completionNote,
            newSituation: item.newSituation,
            sortOrder: item.sortOrder,
            createdAt: item.createdAt,
            updatedAt: item.updatedAt
          }
        });
      }

      if (data.automationSetting) {
        const setting = data.automationSetting;
        const settingData: Prisma.AutomationSettingUncheckedCreateInput = {
          id: setting.id,
          userId: adminId,
          morningGenerateTime: setting.morningGenerateTime,
          eveningReviewTime: setting.eveningReviewTime,
          aiAutoGenerate: setting.aiAutoGenerate,
          requireConfirmation: setting.requireConfirmation,
          robotEnabled: setting.robotEnabled,
          robotProvider: setting.robotProvider,
          robotTargetName: setting.robotTargetName,
          robotWebhookUrl: encryptSecret(setting.robotWebhookUrl),
          robotSecret: encryptSecret(setting.robotSecret),
          robotMentionAll: setting.robotMentionAll,
          morningReminderEnabled: setting.morningReminderEnabled,
          eveningReminderEnabled: setting.eveningReminderEnabled,
          missedDailyTodoAutoGenerateEnabled: setting.missedDailyTodoAutoGenerateEnabled,
          missedDailyTodoDelayMinutes: setting.missedDailyTodoDelayMinutes,
          sendDailyTodo: setting.sendDailyTodo,
          sendDailyReview: setting.sendDailyReview,
          sendWorkReport: setting.sendWorkReport,
          customMessageTemplate: setting.customMessageTemplate,
          createdAt: setting.createdAt,
          updatedAt: setting.updatedAt
        };
        await tx.automationSetting.upsert({
          where: { userId: adminId },
          update: { ...settingData, id: undefined, userId: undefined },
          create: settingData
        });
      }

      if (data.aiSetting) {
        const setting = data.aiSetting;
        const settingData: Prisma.AiSettingUncheckedCreateInput = {
          id: setting.id,
          userId: adminId,
          enabled: setting.enabled,
          providerName: setting.providerName,
          baseUrl: setting.baseUrl,
          apiKey: encryptSecret(setting.apiKey),
          model: setting.model,
          temperature: setting.temperature,
          skillMode: setting.skillMode,
          skillPrompt: setting.skillPrompt,
          projectPrompt: setting.projectPrompt,
          dailyPlanPrompt: setting.dailyPlanPrompt,
          createdAt: setting.createdAt,
          updatedAt: setting.updatedAt
        };
        await tx.aiSetting.upsert({
          where: { userId: adminId },
          update: { ...settingData, id: undefined, userId: undefined },
          create: settingData
        });
      }

      for (const log of data.aiLogs) {
        await tx.aiGenerationLog.upsert({
          where: { id: log.id },
          update: {
            userId: adminId,
            kind: log.kind,
            model: log.model,
            inputJson: log.inputJson,
            outputJson: log.outputJson,
            createdAt: log.createdAt
          },
          create: {
            id: log.id,
            userId: adminId,
            kind: log.kind,
            model: log.model,
            inputJson: log.inputJson,
            outputJson: log.outputJson,
            createdAt: log.createdAt
          }
        });
      }
    },
    {
      maxWait: 15_000,
      timeout: 120_000
    }
  );
}

async function verify(adminId: string, expected: ReturnType<typeof summarize>) {
  const actual = {
    projects: await prisma.project.count({ where: { userId: adminId } }),
    tasks: await prisma.task.count({ where: { userId: adminId } }),
    dailyPlans: await prisma.dailyPlan.count({ where: { userId: adminId } }),
    dailyPlanItems: await prisma.dailyPlanItem.count({ where: { userId: adminId } }),
    automationSettings: await prisma.automationSetting.count({ where: { userId: adminId } }),
    aiSettings: await prisma.aiSetting.count({ where: { userId: adminId } }),
    aiGenerationLogs: await prisma.aiGenerationLog.count({ where: { userId: adminId } })
  };
  const [relationCheck] = await prisma.$queryRaw<Array<{ count: number }>>`
    SELECT COUNT(*)::int AS count
    FROM "DailyPlanItem" item
    LEFT JOIN "Task" task
      ON task."id" = item."taskId" AND task."userId" = item."userId"
    LEFT JOIN "DailyPlan" plan
      ON plan."id" = item."dailyPlanId" AND plan."userId" = item."userId"
    WHERE item."userId" = ${adminId}
      AND (task."id" IS NULL OR plan."id" IS NULL)
  `;
  const missingRelations = relationCheck?.count ?? 0;

  console.log(JSON.stringify({ expected, actual, missingRelations }, null, 2));
  if (
    missingRelations !== 0 ||
    (Object.keys(expected) as Array<keyof typeof expected>).some((key) => actual[key] < expected[key])
  ) {
    throw new Error("Migration verification failed.");
  }
}

async function main() {
  if (!process.env.LEGACY_DATABASE_URL) {
    throw new Error("LEGACY_DATABASE_URL is required.");
  }
  const admin = await findAdmin();
  const data = await readLegacyData();
  const counts = summarize(data);

  console.log(JSON.stringify({ mode: applyChanges ? "apply" : "dry-run", adminId: admin.id, counts }, null, 2));
  if (!applyChanges) {
    console.log("Dry-run complete. Re-run with --apply after stopping PM2 and backing up SQLite.");
    return;
  }

  await migrate(admin.id, data);
  await verify(admin.id, counts);
  console.log("SQLite to PostgreSQL migration completed.");
}

main()
  .then(async () => {
    await legacy.$disconnect();
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error(error instanceof Error ? error.message : error);
    await legacy.$disconnect();
    await prisma.$disconnect();
    process.exit(1);
  });
