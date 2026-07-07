import { DailyPlanStatus, Prisma, ProjectStatus, TaskStatus } from "@prisma/client";
import { getAiSetting } from "@/lib/ai-settings-service";
import { prisma } from "@/lib/prisma";
import { generateDailyPlanWithSetting } from "@/lib/llm-service";
import type { CandidateTask, ProjectWithTasks } from "@/types/planner";
import { ensureDailyReviewSchema } from "@/lib/review-schema";

const availableBlocks = [
  { startTime: "09:00", maxMinutes: 90 },
  { startTime: "10:45", maxMinutes: 60 },
  { startTime: "13:30", maxMinutes: 60 },
  { startTime: "15:00", maxMinutes: 60 },
  { startTime: "19:30", maxMinutes: 45 }
];

export const dailyPlanInclude = {
  items: {
    include: {
      task: {
        include: {
          project: true
        }
      }
    },
    orderBy: {
      sortOrder: "asc"
    }
  }
} satisfies Prisma.DailyPlanInclude;

export async function getDailyPlan(date: string) {
  await ensureDailyReviewSchema();
  return prisma.dailyPlan.findUnique({
    where: { date },
    include: dailyPlanInclude
  });
}

export async function getProjectBoardData() {
  return prisma.project.findMany({
    where: {
      status: {
        in: [ProjectStatus.ACTIVE, ProjectStatus.PAUSED]
      }
    },
    include: {
      tasks: {
        orderBy: [{ priority: "asc" }, { dueDate: "asc" }]
      }
    },
    orderBy: [{ type: "asc" }, { priority: "asc" }, { deadline: "asc" }]
  });
}

export async function generateDailyPlan(date: string) {
  await ensureDailyReviewSchema();
  const projects = (await prisma.project.findMany({
    where: { status: ProjectStatus.ACTIVE },
    include: {
      tasks: {
        where: {
          status: {
            in: [TaskStatus.TODO, TaskStatus.DOING, TaskStatus.DEFERRED]
          }
        }
      }
    }
  })) as ProjectWithTasks[];

  const candidateTasks = (await prisma.task.findMany({
    where: {
      status: {
        in: [TaskStatus.TODO, TaskStatus.DOING, TaskStatus.DEFERRED]
      },
      project: {
        status: ProjectStatus.ACTIVE
      }
    },
    include: {
      project: true
    }
  })) as CandidateTask[];

  const input = {
    date,
    projects,
    candidateTasks,
    availableBlocks,
    history: {
      completionRate: 0.72,
      deferredCount: candidateTasks.filter((task) => task.status === TaskStatus.DEFERRED).length
    }
  };

  const aiSetting = await getAiSetting();
  const generation = await generateDailyPlanWithSetting(input, aiSetting);
  const output = generation.output;

  const plan = await prisma.$transaction(async (tx) => {
    const existing = await tx.dailyPlan.findUnique({ where: { date } });
    if (existing) {
      await tx.dailyPlanItem.deleteMany({ where: { dailyPlanId: existing.id } });
    }

    const dailyPlan = await tx.dailyPlan.upsert({
      where: { date },
      update: {
        status: DailyPlanStatus.DRAFT,
        summary: output.summary,
        aiRationale: output.rationale
      },
      create: {
        date,
        status: DailyPlanStatus.DRAFT,
        summary: output.summary,
        aiRationale: output.rationale
      }
    });

    await tx.dailyPlanItem.createMany({
      data: output.items.map((item, index) => ({
        dailyPlanId: dailyPlan.id,
        taskId: item.taskId,
        startTime: item.startTime,
        endTime: item.endTime,
        note: item.note,
        source: "AI",
        sortOrder: index
      }))
    });

    await tx.aiGenerationLog.create({
      data: {
        kind: "DAILY_PLAN",
        model: generation.model,
        inputJson: JSON.stringify(input, (_key, value) => (value instanceof Date ? value.toISOString() : value)),
        outputJson: JSON.stringify({
          provider: generation.provider,
          usedRealLlm: generation.usedRealLlm,
          output
        })
      }
    });

    return tx.dailyPlan.findUnique({
      where: { id: dailyPlan.id },
      include: dailyPlanInclude
    });
  });

  return plan;
}

export async function publishDailyPlan(date: string) {
  await ensureDailyReviewSchema();
  return prisma.dailyPlan.update({
    where: { date },
    data: { status: DailyPlanStatus.PUBLISHED },
    include: dailyPlanInclude
  });
}
