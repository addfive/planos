import { addDaysToDateInput, normalizeDateInput, toDateInput } from "@/lib/project-dates";

export type ProjectStageType = "WORK" | "STUDY";

export type ProjectStagePlanItem = {
  label: string;
  description: string;
  startDate: string;
  endDate: string;
};

type StageTemplate = {
  label: string;
  description: string;
};

type StagePlanContext = {
  type: ProjectStageType;
  currentStage?: string | null;
  progress?: number | string | null;
  createdAt?: Date | string | null;
  startDate?: string | null;
  deadline?: Date | string | null;
};

export const workStageSteps: StageTemplate[] = [
  { label: "目标澄清", description: "定义边界和交付标准" },
  { label: "方案设计", description: "拆解路径和关键依赖" },
  { label: "执行推进", description: "完成核心任务和产出" },
  { label: "联调验收", description: "检查质量并处理问题" },
  { label: "复盘归档", description: "沉淀经验和后续动作" }
];

export const studyStageSteps: StageTemplate[] = [
  { label: "目标澄清", description: "明确学习范围和验收标准" },
  { label: "知识输入", description: "阅读课程和建立笔记" },
  { label: "刻意练习", description: "完成练习并修正弱点" },
  { label: "输出应用", description: "形成作品或讲解输出" },
  { label: "复盘巩固", description: "总结错题和明日重点" }
];

export function getBaseStageSteps(type: ProjectStageType) {
  return type === "STUDY" ? studyStageSteps : workStageSteps;
}

export function normalizeStageLabel(stage: string) {
  return stage.trim().replace(/\s+/g, "");
}

function getProgressNumber(progress: number | string | null | undefined) {
  return Math.min(100, Math.max(0, Number(progress || 0)));
}

function getDateInput(value: Date | string | null | undefined) {
  if (!value) return null;
  if (value instanceof Date) return toDateInput(value);
  const normalized = normalizeDateInput(value);
  if (normalized) return normalized;
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : toDateInput(parsed);
}

function daysBetween(startDate: string, endDate: string) {
  const start = new Date(`${startDate}T00:00:00`);
  const end = new Date(`${endDate}T00:00:00`);
  return Math.max(0, Math.round((end.getTime() - start.getTime()) / 86400000));
}

export function getStageTemplates(type: ProjectStageType, currentStage?: string | null, progress?: number | string | null) {
  const baseSteps = getBaseStageSteps(type);
  const normalizedCurrent = normalizeStageLabel(currentStage ?? "");

  if (!normalizedCurrent) return baseSteps;
  if (baseSteps.some((step) => normalizeStageLabel(step.label) === normalizedCurrent)) return baseSteps;

  const inferredIndex = Math.min(
    baseSteps.length - 1,
    Math.max(0, Math.round((getProgressNumber(progress) / 100) * (baseSteps.length - 1)))
  );
  const steps = [...baseSteps];
  steps.splice(inferredIndex, 0, {
    label: currentStage?.trim() || "自定义阶段",
    description: "当前自定义阶段"
  });

  return steps;
}

export function getActiveStageIndex(stages: Array<{ label: string }>, currentStage?: string | null) {
  const normalizedCurrent = normalizeStageLabel(currentStage ?? "");
  if (!normalizedCurrent) return -1;
  return stages.findIndex((stage) => normalizeStageLabel(stage.label) === normalizedCurrent);
}

export function buildDefaultStagePlan(context: StagePlanContext): ProjectStagePlanItem[] {
  const templates = getStageTemplates(context.type, context.currentStage, context.progress);
  const startDate = getDateInput(context.startDate) ?? getDateInput(context.createdAt) ?? toDateInput(new Date());
  const fallbackEnd = addDaysToDateInput(startDate, context.type === "STUDY" ? 35 : 21);
  const deadline = getDateInput(context.deadline);
  const endDate = deadline && deadline >= startDate ? deadline : fallbackEnd;
  const totalDays = daysBetween(startDate, endDate) + 1;

  return templates.map((template, index) => {
    const stageStartOffset = Math.floor((totalDays * index) / templates.length);
    const nextStageStartOffset = Math.floor((totalDays * (index + 1)) / templates.length);
    const stageStartDate = addDaysToDateInput(startDate, stageStartOffset);
    const stageEndDate =
      index === templates.length - 1
        ? endDate
        : addDaysToDateInput(startDate, Math.max(stageStartOffset, nextStageStartOffset - 1));

    return {
      ...template,
      startDate: stageStartDate,
      endDate: stageEndDate
    };
  });
}

function parseStagePlan(value: unknown) {
  if (!value) return [];
  if (Array.isArray(value)) return value;
  if (typeof value !== "string") return [];

  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function normalizeStageItem(item: unknown, index: number, context: StagePlanContext) {
  if (!item || typeof item !== "object") return null;

  const stage = item as {
    label?: unknown;
    description?: unknown;
    startDate?: unknown;
    endDate?: unknown;
  };
  const label = typeof stage.label === "string" ? stage.label.trim() : "";
  if (!label) return null;

  const projectStartDate = getDateInput(context.startDate) ?? getDateInput(context.createdAt) ?? toDateInput(new Date());
  const fallbackEnd = addDaysToDateInput(projectStartDate, context.type === "STUDY" ? 35 : 21);
  const projectDeadline = getDateInput(context.deadline);
  const projectEndDate = projectDeadline && projectDeadline >= projectStartDate ? projectDeadline : fallbackEnd;
  const fallback = buildDefaultStagePlan(context);
  const fallbackStage = fallback[Math.min(index, fallback.length - 1)];
  const startFallback = fallbackStage?.startDate ?? projectStartDate;
  const endFallback = fallbackStage?.endDate ?? projectEndDate;
  const startDateCandidate = typeof stage.startDate === "string" ? normalizeDateInput(stage.startDate) : null;
  const startDate = startDateCandidate && startDateCandidate >= projectStartDate ? startDateCandidate : startFallback;
  const endDateCandidate = typeof stage.endDate === "string" ? normalizeDateInput(stage.endDate) : null;
  const endDate = endDateCandidate && endDateCandidate >= startDate ? endDateCandidate : endFallback;

  return {
    label,
    description:
      typeof stage.description === "string" && stage.description.trim()
        ? stage.description.trim()
        : fallbackStage?.description ?? "自定义阶段",
    startDate,
    endDate
  };
}

export function normalizeProjectStagePlan(value: unknown, context: StagePlanContext): ProjectStagePlanItem[] {
  const fallback = buildDefaultStagePlan(context);
  const existing = parseStagePlan(value);
  const customStages = existing
    .map((item, index) => normalizeStageItem(item, index, context))
    .filter((stage): stage is ProjectStagePlanItem => Boolean(stage))
    .slice(0, 9);

  if (customStages.length) return customStages;

  const byLabel = new Map<string, any>();

  for (const item of existing) {
    if (!item || typeof item !== "object") continue;
    const label = typeof item.label === "string" ? item.label.trim() : "";
    if (!label) continue;
    byLabel.set(normalizeStageLabel(label), item);
  }

  return fallback.map((stage) => {
    const existingStage = byLabel.get(normalizeStageLabel(stage.label));
    const startDate = normalizeDateInput(existingStage?.startDate) ?? stage.startDate;
    const normalizedEndDate = normalizeDateInput(existingStage?.endDate);
    const endDate = normalizedEndDate && normalizedEndDate >= startDate ? normalizedEndDate : stage.endDate;

    return {
      label: stage.label,
      description:
        typeof existingStage?.description === "string" && existingStage.description.trim()
          ? existingStage.description.trim()
          : stage.description,
      startDate,
      endDate
    };
  });
}

export function getCurrentStagePlanItem(stages: ProjectStagePlanItem[], currentStage?: string | null) {
  const activeIndex = getActiveStageIndex(stages, currentStage);
  if (activeIndex >= 0) return stages[activeIndex];
  return stages[0] ?? null;
}
