import { DailyPlanStatus, TaskStatus } from "@prisma/client";
import type { AiSetting, Prisma } from "@prisma/client";
import { DEFAULT_DAILY_REVIEW_PROMPT, getSkillPrompt } from "@/lib/ai-defaults";
import { getAiSetting } from "@/lib/ai-settings-service";
import { callLlmJson, isRealLlmEnabled } from "@/lib/llm-api";
import { dailyPlanInclude } from "@/lib/planner-service";
import { prisma } from "@/lib/prisma";

type ReviewPlan = Prisma.DailyPlanGetPayload<{ include: typeof dailyPlanInclude }>;

export type ReviewItemInput = {
  id?: string;
  reviewStatus?: TaskStatus;
  actualMinutes?: number | string | null;
  completionNote?: string | null;
  newSituation?: string | null;
};

export type DailyReviewInput = {
  date: string;
  reviewNotes?: string | null;
  reviewNewSituation?: string | null;
  items?: ReviewItemInput[];
};

type DailyReviewAiOutput = {
  reviewSummary: string;
  workReviewSummary: string;
  studyReviewSummary: string;
  tomorrowSuggestion: string;
  completedItems: string[];
  deferredItems: string[];
  newFindings: string[];
};

type DailyReviewGenerationResult = {
  output: DailyReviewAiOutput;
  model: string;
  provider: string;
  usedRealLlm: boolean;
  fallbackReason?: string;
};

const validStatuses = new Set<TaskStatus>(["TODO", "DOING", "DONE", "DEFERRED"]);

function normalizeReviewStatus(value: unknown, fallback: TaskStatus) {
  return validStatuses.has(value as TaskStatus) ? (value as TaskStatus) : fallback;
}

function normalizeMinutes(value: unknown, fallback: number) {
  const minutes = Number(value ?? fallback);
  return Math.max(0, Math.min(720, Number.isFinite(minutes) ? Math.round(minutes) : fallback));
}

function cleanText(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function normalizeStringArray(value: unknown) {
  return Array.isArray(value)
    ? value
        .filter((item): item is string => typeof item === "string" && item.trim().length > 0)
        .map((item) => item.trim())
        .slice(0, 12)
    : [];
}

function statusText(status: TaskStatus) {
  const labels: Record<TaskStatus, string> = {
    TODO: "未开始",
    DOING: "进行中",
    DONE: "已完成",
    DEFERRED: "延期"
  };
  return labels[status];
}

function getReviewedItems(plan: ReviewPlan) {
  return plan.items.map((item) => ({
    id: item.id,
    time: `${item.startTime}-${item.endTime}`,
    title: item.task.title,
    projectName: item.task.project.name,
    projectType: item.task.project.type,
    projectStage: item.task.project.currentStage,
    projectRisk: item.task.project.risk,
    priority: item.task.priority,
    plannedMinutes: item.task.estimatedMinutes,
    actualMinutes: item.actualMinutes ?? item.task.estimatedMinutes,
    status: item.reviewStatus ?? item.task.status,
    statusText: statusText(item.reviewStatus ?? item.task.status),
    note: item.completionNote ?? "",
    newSituation: item.newSituation ?? ""
  }));
}

function buildMockReview(plan: ReviewPlan): DailyReviewAiOutput {
  const items = getReviewedItems(plan);
  const completed = items.filter((item) => item.status === "DONE");
  const deferred = items.filter((item) => item.status === "DEFERRED" || item.status === "TODO");
  const doing = items.filter((item) => item.status === "DOING");
  const workItems = items.filter((item) => item.projectType === "WORK");
  const studyItems = items.filter((item) => item.projectType === "STUDY");
  const newFindings = [
    cleanText(plan.reviewNewSituation),
    ...items.map((item) => cleanText(item.newSituation))
  ].filter(Boolean);

  return {
    reviewSummary: `今日核对 ${items.length} 项任务，完成 ${completed.length} 项，进行中 ${doing.length} 项，延期或未开始 ${deferred.length} 项。${plan.reviewNotes ? `总体备注：${plan.reviewNotes}` : ""}`.trim(),
    workReviewSummary: workItems.length
      ? `工作事项 ${workItems.length} 项，完成 ${workItems.filter((item) => item.status === "DONE").length} 项。${workItems
          .slice(0, 3)
          .map((item) => `${item.projectName}：${item.title}（${item.statusText}）`)
          .join("；")}`
      : "今日没有安排工作事项。",
    studyReviewSummary: studyItems.length
      ? `学习内容 ${studyItems.length} 项，完成 ${studyItems.filter((item) => item.status === "DONE").length} 项。${studyItems
          .slice(0, 3)
          .map((item) => `${item.projectName}：${item.title}（${item.statusText}）`)
          .join("；")}`
      : "今日没有安排学习内容。",
    tomorrowSuggestion: deferred.length
      ? `明日优先处理 ${deferred[0].projectName} 的「${deferred[0].title}」，并为延期事项预留更明确的时间块。`
      : "明日可以延续已完成项目的下一步任务，并保留一段低压力复盘时间。",
    completedItems: completed.map((item) => item.title),
    deferredItems: deferred.map((item) => item.title),
    newFindings
  };
}

function normalizeReviewOutput(output: Partial<DailyReviewAiOutput>, plan: ReviewPlan): DailyReviewAiOutput {
  const fallback = buildMockReview(plan);

  return {
    reviewSummary: cleanText(output.reviewSummary) || fallback.reviewSummary,
    workReviewSummary: cleanText(output.workReviewSummary) || fallback.workReviewSummary,
    studyReviewSummary: cleanText(output.studyReviewSummary) || fallback.studyReviewSummary,
    tomorrowSuggestion: cleanText(output.tomorrowSuggestion) || fallback.tomorrowSuggestion,
    completedItems: normalizeStringArray(output.completedItems).length
      ? normalizeStringArray(output.completedItems)
      : fallback.completedItems,
    deferredItems: normalizeStringArray(output.deferredItems).length
      ? normalizeStringArray(output.deferredItems)
      : fallback.deferredItems,
    newFindings: normalizeStringArray(output.newFindings).length ? normalizeStringArray(output.newFindings) : fallback.newFindings
  };
}

async function generateDailyReviewWithSetting(plan: ReviewPlan, setting: AiSetting): Promise<DailyReviewGenerationResult> {
  if (!isRealLlmEnabled(setting)) {
    return {
      output: buildMockReview(plan),
      model: "mock-daily-review-v1",
      provider: "Mock LLM",
      usedRealLlm: false
    };
  }

  const payload = {
    date: plan.date,
    planStatus: plan.status,
    planSummary: plan.summary,
    planRationale: plan.aiRationale,
    reviewNotes: plan.reviewNotes,
    reviewNewSituation: plan.reviewNewSituation,
    items: getReviewedItems(plan)
  };

  try {
    const output = await callLlmJson<Partial<DailyReviewAiOutput>>({
      setting,
      maxTokens: 4096,
      messages: [
        {
          role: "system",
          content: [
            DEFAULT_DAILY_REVIEW_PROMPT,
            `采用的 review skill：${setting.skillMode}`,
            getSkillPrompt(setting.skillMode, setting.skillPrompt),
            "Return compact valid JSON only. Do not output Markdown."
          ].join("\n\n")
        },
        {
          role: "user",
          content: `请基于以下每日执行记录生成回顾报告：\n${JSON.stringify(payload)}`
        }
      ]
    });

    return {
      output: normalizeReviewOutput(output, plan),
      model: setting.model,
      provider: setting.providerName,
      usedRealLlm: true
    };
  } catch (error) {
    return {
      output: buildMockReview(plan),
      model: "mock-daily-review-v1",
      provider: "Mock LLM",
      usedRealLlm: false,
      fallbackReason: error instanceof Error ? error.message : "真实 LLM 总结失败"
    };
  }
}

export async function getDailyReview(userId: string, date: string) {
  return prisma.dailyPlan.findUnique({
    where: { userId_date: { userId, date } },
    include: dailyPlanInclude
  });
}

export async function completeDailyReview(userId: string, input: DailyReviewInput) {
  const existingPlan = await prisma.dailyPlan.findUnique({
    where: { userId_date: { userId, date: input.date } },
    include: dailyPlanInclude
  });

  if (!existingPlan) {
    throw new Error("今天还没有待办计划，无法进行回顾");
  }

  const inputById = new Map((input.items ?? []).filter((item) => item.id).map((item) => [item.id as string, item]));

  await prisma.$transaction(async (tx) => {
    await Promise.all(
      existingPlan.items.map(async (item) => {
        const itemInput = inputById.get(item.id);
        const reviewStatus = normalizeReviewStatus(itemInput?.reviewStatus, item.task.status);
        const actualMinutes = normalizeMinutes(itemInput?.actualMinutes, item.task.estimatedMinutes);
        const completionNote = cleanText(itemInput?.completionNote);
        const newSituation = cleanText(itemInput?.newSituation);

        await tx.dailyPlanItem.update({
          where: { id: item.id, userId },
          data: {
            reviewStatus,
            actualMinutes,
            completionNote: completionNote || null,
            newSituation: newSituation || null
          }
        });

        await tx.task.update({
          where: { id_userId: { id: item.taskId, userId } },
          data: { status: reviewStatus }
        });
      })
    );

    await tx.dailyPlan.update({
      where: { id_userId: { id: existingPlan.id, userId } },
      data: {
        status: DailyPlanStatus.REVIEWED,
        reviewNotes: cleanText(input.reviewNotes) || null,
        reviewNewSituation: cleanText(input.reviewNewSituation) || null,
        reviewedAt: new Date()
      }
    });
  });

  const reviewedPlan = await prisma.dailyPlan.findUnique({
    where: { userId_date: { userId, date: input.date } },
    include: dailyPlanInclude
  });

  if (!reviewedPlan) {
    throw new Error("每日回顾保存后读取失败");
  }

  const setting = await getAiSetting(userId);
  const generation = await generateDailyReviewWithSetting(reviewedPlan, setting);
  const report = generation.output;

  const finalPlan = await prisma.dailyPlan.update({
    where: { id_userId: { id: reviewedPlan.id, userId } },
    data: {
      status: DailyPlanStatus.REVIEWED,
      reviewSummary: report.reviewSummary,
      workReviewSummary: report.workReviewSummary,
      studyReviewSummary: report.studyReviewSummary,
      tomorrowSuggestion: report.tomorrowSuggestion
    },
    include: dailyPlanInclude
  });

  await prisma.aiGenerationLog.create({
    data: {
      userId,
      kind: "DAILY_REVIEW",
      model: generation.model,
      inputJson: JSON.stringify(input),
      outputJson: JSON.stringify({
        provider: generation.provider,
        usedRealLlm: generation.usedRealLlm,
        fallbackReason: generation.fallbackReason,
        output: report
      })
    }
  });

  return {
    plan: finalPlan,
    report,
    aiProvider: generation.provider,
    aiModel: generation.model,
    usedRealLlm: generation.usedRealLlm,
    fallbackReason: generation.fallbackReason
  };
}
