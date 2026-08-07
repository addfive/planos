import type { AiSetting } from "@prisma/client";
import { DEFAULT_PROJECT_PROMPT, getSkillPrompt } from "@/lib/ai-defaults";
import { callLlmJson, isRealLlmEnabled } from "@/lib/llm-api";
import { addDaysToDateInput, normalizeScheduleDate, resolveProjectSchedule } from "@/lib/project-dates";
import { collectProjectResourceContext } from "@/lib/project-resource-context";
import { buildDefaultStagePlan, normalizeProjectStagePlan, type ProjectStagePlanItem } from "@/lib/project-stages";

type ProjectTypeValue = "WORK" | "STUDY";
type PriorityValue = "P0" | "P1" | "P2" | "P3";

export type GeneratedProjectTask = {
  title: string;
  priority: PriorityValue;
  estimatedMinutes: number;
  dueDate?: string;
  description?: string;
};

export type GeneratedProjectDraft = {
  name: string;
  type: ProjectTypeValue;
  priority: PriorityValue;
  progress: number;
  deadline: string;
  description: string;
  currentStage: string;
  risk: string;
  color: string;
  scheduleBaseDate?: string;
  explicitStartDate?: string | null;
  stagePlan?: ProjectStagePlanItem[];
  recommendationReason: string;
  adjustableFields: string[];
  tasks: GeneratedProjectTask[];
};

export type ProjectDraftGenerationResult = {
  draft: GeneratedProjectDraft;
  model: string;
  provider: string;
  usedRealLlm: boolean;
};

const palette = ["#2563EB", "#059669", "#7C3AED", "#EA580C", "#0F766E", "#DB2777"];
const priorities: PriorityValue[] = ["P0", "P1", "P2", "P3"];

export function resolveProjectPrompt(projectPrompt?: string | null) {
  return projectPrompt?.trim() || DEFAULT_PROJECT_PROMPT;
}

function toDateInput(date: Date) {
  return date.toISOString().slice(0, 10);
}

function addDays(days: number, baseDate?: string) {
  return addDaysToDateInput(baseDate ?? resolveProjectSchedule({}).baseDate, days);
}

function inferType(prompt: string): ProjectTypeValue {
  return /学习|课程|阅读|考试|英语|编程|训练|研究|笔记/i.test(prompt) ? "STUDY" : "WORK";
}

function compactGoal(prompt: string) {
  const normalized = prompt.trim().replace(/\s+/g, " ");
  if (!normalized) return "新项目";
  return normalized.length > 18 ? normalized.slice(0, 18) : normalized;
}

function normalizeType(value: unknown, fallback: ProjectTypeValue): ProjectTypeValue {
  return value === "WORK" || value === "STUDY" ? value : fallback;
}

function normalizePriority(value: unknown): PriorityValue {
  return priorities.includes(value as PriorityValue) ? (value as PriorityValue) : "P2";
}

function normalizeDate(value: unknown, fallback: string) {
  if (typeof value !== "string") return fallback;
  return /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : fallback;
}

export function generateProjectDraft(input: { prompt?: string; type?: ProjectTypeValue }): GeneratedProjectDraft {
  const prompt = input.prompt?.trim() || "为一个重要目标建立可执行项目";
  const type = input.type ?? inferType(prompt);
  const goal = compactGoal(prompt);
  const color = palette[Math.abs(goal.length + prompt.length) % palette.length];
  const schedule = resolveProjectSchedule({ prompt });
  const deadline = addDays(type === "STUDY" ? 35 : 21, schedule.baseDate);
  const taskPrefix = goal.replace(/[，。,.!?！？]$/g, "");
  const stagePlan = buildDefaultStagePlan({
    type,
    currentStage: "目标澄清",
    progress: 0,
    startDate: schedule.baseDate,
    deadline
  });

  return {
    name: `${goal}推进计划`,
    type,
    priority: "P2",
    progress: 0,
    deadline,
    description:
      type === "STUDY"
        ? `围绕“${prompt}”建立学习闭环，按主题拆解输入、练习、输出和复盘，保证每天能从项目任务池中生成可执行任务。`
        : `围绕“${prompt}”建立项目推进节奏，明确交付物、里程碑和风险项，让每日计划能自动从下一步任务中生成。`,
    currentStage: "目标澄清",
    risk: "范围和完成标准还需要在第一轮推进中收敛",
    color,
    scheduleBaseDate: schedule.baseDate,
    explicitStartDate: schedule.explicitStartDate,
    stagePlan,
    recommendationReason:
      "AI 将目标拆成项目描述、阶段、风险和前三个可执行任务，便于直接进入项目看板和每日计划生成器。",
    adjustableFields: ["截止日期", "阶段名称", "项目风险", "前三个任务的优先级和耗时"],
    tasks: [
      {
        title: `定义 ${taskPrefix} 的完成标准`,
        priority: "P1",
        estimatedMinutes: 45,
        dueDate: addDays(2, schedule.baseDate),
        description: "明确验收条件、最小交付物和不做事项。"
      },
      {
        title: `拆解 ${taskPrefix} 的里程碑`,
        priority: "P2",
        estimatedMinutes: 50,
        dueDate: addDays(4, schedule.baseDate),
        description: "把长期目标拆成 2-4 个阶段，并标记依赖和风险。"
      },
      {
        title: `完成 ${taskPrefix} 的第一版行动清单`,
        priority: "P1",
        estimatedMinutes: 60,
        dueDate: addDays(6, schedule.baseDate),
        description: "形成可以进入今日待办生成器的任务池。"
      }
    ]
  };
}

function normalizeProjectDraft(
  raw: Partial<GeneratedProjectDraft>,
  input: { prompt?: string; type?: ProjectTypeValue }
): GeneratedProjectDraft {
  const schedule = resolveProjectSchedule({ prompt: input.prompt });
  const fallback = generateProjectDraft(input);
  const type = normalizeType(raw.type, input.type ?? fallback.type);
  const progress = Math.max(0, Math.min(100, Number(raw.progress ?? 0)));
  const deadline = normalizeScheduleDate(raw.deadline, fallback.deadline, schedule.baseDate);
  const currentStage =
    typeof raw.currentStage === "string" && raw.currentStage.trim() ? raw.currentStage.trim() : fallback.currentStage;
  const stagePlan = normalizeProjectStagePlan(raw.stagePlan, {
    type,
    currentStage,
    progress,
    startDate: schedule.baseDate,
    deadline
  });
  const tasks = (raw.tasks ?? [])
    .map((task) => ({
      title: typeof task.title === "string" && task.title.trim() ? task.title.trim() : "",
      priority: normalizePriority(task.priority),
      estimatedMinutes: Math.max(15, Math.min(240, Number(task.estimatedMinutes ?? 45))),
      dueDate: normalizeScheduleDate(task.dueDate, addDays(5, schedule.baseDate), schedule.baseDate),
      description: typeof task.description === "string" ? task.description : undefined
    }))
    .filter((task) => task.title)
    .slice(0, 6);

  return {
    name: typeof raw.name === "string" && raw.name.trim() ? raw.name.trim().slice(0, 40) : fallback.name,
    type,
    priority: normalizePriority(raw.priority),
    progress,
    deadline,
    description:
      typeof raw.description === "string" && raw.description.trim() ? raw.description.trim() : fallback.description,
    currentStage,
    risk: typeof raw.risk === "string" && raw.risk.trim() ? raw.risk.trim() : fallback.risk,
    color: typeof raw.color === "string" && /^#[0-9A-Fa-f]{6}$/.test(raw.color) ? raw.color : fallback.color,
    scheduleBaseDate: schedule.baseDate,
    explicitStartDate: schedule.explicitStartDate,
    stagePlan,
    recommendationReason:
      typeof raw.recommendationReason === "string" && raw.recommendationReason.trim()
        ? raw.recommendationReason.trim()
        : fallback.recommendationReason,
    adjustableFields:
      Array.isArray(raw.adjustableFields) && raw.adjustableFields.length
        ? raw.adjustableFields.filter((field): field is string => typeof field === "string").slice(0, 6)
        : fallback.adjustableFields,
    tasks: tasks.length ? tasks : fallback.tasks
  };
}

export async function generateProjectDraftWithSetting(
  input: { prompt?: string; type?: ProjectTypeValue },
  setting: AiSetting
): Promise<ProjectDraftGenerationResult> {
  const schedule = resolveProjectSchedule({ prompt: input.prompt });

  if (isRealLlmEnabled(setting)) {
    const linkedResources = await collectProjectResourceContext(input.prompt);
    const systemPrompt = [
      resolveProjectPrompt(setting.projectPrompt),
      `采用的 project skill：${setting.skillMode}`,
      getSkillPrompt(setting.skillMode, setting.skillPrompt),
      [
        `Project creation date: ${schedule.createdDate}.`,
        `Effective schedule start date: ${schedule.baseDate}.`,
        schedule.explicitStartDate
          ? `The user explicitly set the start date to ${schedule.explicitStartDate}.`
          : "The user did not explicitly set a start date; all project deadline and task dueDate values must be on or after the project creation date.",
        "Return only YYYY-MM-DD dates. Do not invent dates before the effective schedule start date.",
        "If linkedResources are provided, use their title, description and excerpt to personalize study stages, task names and milestone dates."
      ].join(" ")
    ].join("\n\n");

    const output = await callLlmJson<Partial<GeneratedProjectDraft>>({
      setting,
      messages: [
        { role: "system", content: systemPrompt },
        {
          role: "user",
          content: `请基于以下用户资料生成项目草案。资料可能包含目标、限定时间、相关人员、交付物、课程/教材/视频链接、考试阶段、风险和已有进度；请把这些内容用于阶段排期、任务拆解和风险判断：\n${JSON.stringify({
            rawUserInput: input.prompt,
            requestedType: input.type,
            createdDate: schedule.createdDate,
            scheduleBaseDate: schedule.baseDate,
            explicitStartDate: schedule.explicitStartDate,
            linkedResources,
            requiredExtraction: [
              "目标和交付物",
              "起始时间、截止时间、阶段节点",
              "相关人员、角色、协作依赖",
              "课程名、教材名、视频链接、章节范围",
              "学习限时、考试时间、考试阶段",
              "风险、资源限制、已有进度"
            ],
            outputRequirement:
              "stagePlan 必须体现用户资料中的时间、人员、课程、教材、视频或考试约束；学习项目禁止返回固定通用阶段，阶段名称要根据 linkedResources 或用户资料个性化。"
          })}`
        }
      ],
      maxTokens: 4096
    });

    return {
      draft: normalizeProjectDraft(output, input),
      model: setting.model,
      provider: setting.providerName,
      usedRealLlm: true
    };
  }

  return {
    draft: generateProjectDraft(input),
    model: "mock-project-builder-v1",
    provider: "Mock LLM",
    usedRealLlm: false
  };
}
