import type { AiSetting } from "@prisma/client";
import type { GenerateDailyPlanInput, GeneratedDailyPlan, GeneratedPlanItem } from "@/types/planner";
import { DEFAULT_DAILY_PLAN_PROMPT, getSkillPrompt } from "@/lib/ai-defaults";
import { addMinutesToTime } from "@/lib/date";
import { callLlmJson, isRealLlmEnabled } from "@/lib/llm-api";

export interface LLMService {
  generateDailyPlan(input: GenerateDailyPlanInput): Promise<GeneratedDailyPlan>;
}

export type DailyPlanGenerationResult = {
  output: GeneratedDailyPlan;
  model: string;
  provider: string;
  usedRealLlm: boolean;
};

const priorityScore = {
  P0: 100,
  P1: 70,
  P2: 40,
  P3: 15
};

const priorityOrder = ["P0", "P1", "P2", "P3"] as const;

function deadlineScore(dueDate?: Date | null) {
  if (!dueDate) return 0;
  const now = new Date();
  const days = Math.ceil((dueDate.getTime() - now.getTime()) / 86400000);
  if (days <= 1) return 30;
  if (days <= 3) return 20;
  if (days <= 7) return 10;
  return 0;
}

function riskScore(risk?: string | null) {
  return risk ? 12 : 0;
}

export class MockLLMService implements LLMService {
  async generateDailyPlan(input: GenerateDailyPlanInput): Promise<GeneratedDailyPlan> {
    const ranked = input.candidateTasks
      .map((task) => ({
        task,
        score:
          priorityScore[task.priority] +
          priorityScore[task.project.priority] * 0.35 +
          deadlineScore(task.dueDate) +
          riskScore(task.project.risk) +
          (task.status === "DOING" ? 8 : 0)
      }))
      .sort((a, b) => b.score - a.score);

    const selected = ranked.slice(0, input.availableBlocks.length);

    for (const priority of priorityOrder) {
      const counts = selected.reduce<Record<(typeof priorityOrder)[number], number>>(
        (acc, entry) => {
          acc[entry.task.priority] += 1;
          return acc;
        },
        { P0: 0, P1: 0, P2: 0, P3: 0 }
      );

      if (counts[priority] > 0) continue;

      const selectedTaskIds = new Set(selected.map((entry) => entry.task.id));
      const candidate = ranked.find((entry) => entry.task.priority === priority && !selectedTaskIds.has(entry.task.id));
      if (!candidate) continue;

      let replaceIndex = -1;
      for (let index = selected.length - 1; index >= 0; index -= 1) {
        if (counts[selected[index].task.priority] > 1) {
          replaceIndex = index;
          break;
        }
      }

      if (replaceIndex >= 0) selected[replaceIndex] = candidate;
    }

    const items = selected.map((entry, index) => {
      const block = input.availableBlocks[index];
      const minutes = Math.min(entry.task.estimatedMinutes, block.maxMinutes);
      return {
        taskId: entry.task.id,
        startTime: block.startTime,
        endTime: addMinutesToTime(block.startTime, minutes),
        score: entry.score,
        note: `${entry.task.priority} · ${entry.task.project.name} · ${
          entry.task.project.risk ? "项目存在风险，优先推进" : "保持稳定推进"
        }`
      };
    });

    const p0Count = items.filter((item) => {
      const task = input.candidateTasks.find((candidate) => candidate.id === item.taskId);
      return task?.priority === "P0";
    }).length;

    return {
      summary: `已根据 ${input.projects.length} 个活跃项目生成 ${items.length} 个今日任务，其中 P0 ${p0Count} 个。`,
      rationale:
        "Mock AI 按优先级、截止时间、项目风险和历史延期情况排序，把高风险工作任务放到上午深度工作块，学习任务放到下午或晚间低压时段。",
      items
    };
  }
}

type LlmDailyPlanOutput = Partial<GeneratedDailyPlan> & {
  items?: Array<Partial<GeneratedPlanItem>>;
};

function normalizeDailyPlanOutput(output: LlmDailyPlanOutput, input: GenerateDailyPlanInput): GeneratedDailyPlan {
  const candidateIds = new Set(input.candidateTasks.map((task) => task.id));
  const usedIds = new Set<string>();
  const items: GeneratedPlanItem[] = [];

  for (const rawItem of output.items ?? []) {
    const taskId = typeof rawItem.taskId === "string" ? rawItem.taskId : "";
    if (!candidateIds.has(taskId) || usedIds.has(taskId)) continue;

    const block = input.availableBlocks[items.length];
    if (!block) break;

    const task = input.candidateTasks.find((candidate) => candidate.id === taskId);
    const startTime = typeof rawItem.startTime === "string" ? rawItem.startTime : block.startTime;
    const endTime =
      typeof rawItem.endTime === "string"
        ? rawItem.endTime
        : addMinutesToTime(block.startTime, Math.min(task?.estimatedMinutes ?? 45, block.maxMinutes));

    usedIds.add(taskId);
    items.push({
      taskId,
      startTime,
      endTime,
      note: typeof rawItem.note === "string" ? rawItem.note : "由真实 LLM 基于项目进度生成。",
      score: typeof rawItem.score === "number" ? rawItem.score : 0
    });
  }

  if (!items.length) {
    throw new Error("LLM 返回的今日计划没有可用任务");
  }

  return {
    summary: output.summary || `已由真实 LLM 生成 ${items.length} 个今日任务。`,
    rationale: output.rationale || "真实 LLM 根据项目进度、优先级、截止时间和可用时间块生成。",
    items
  };
}

export class ConfiguredLLMService implements LLMService {
  constructor(private readonly setting: AiSetting) {}

  async generateDailyPlan(input: GenerateDailyPlanInput): Promise<GeneratedDailyPlan> {
    const systemPrompt = [
      this.setting.dailyPlanPrompt || DEFAULT_DAILY_PLAN_PROMPT,
      `采用的 planning skill：${this.setting.skillMode}`,
      getSkillPrompt(this.setting.skillMode, this.setting.skillPrompt),
      [
        "Return compact valid JSON only.",
        "Do not output Markdown, comments, analysis, or prose outside JSON.",
        "The top-level JSON object must contain summary, rationale, and items.",
        "Every item must use a taskId from candidateTasks exactly."
      ].join(" ")
    ].join("\n\n");

    const payload = {
      date: input.date,
      availableBlocks: input.availableBlocks,
      history: input.history,
      projects: input.projects.map((project) => ({
        id: project.id,
        name: project.name,
        type: project.type,
        progress: project.progress,
        priority: project.priority,
        deadline: project.deadline,
        currentStage: project.currentStage,
        risk: project.risk,
        tasks: project.tasks.map((task) => ({
          id: task.id,
          title: task.title,
          priority: task.priority,
          status: task.status,
          estimatedMinutes: task.estimatedMinutes,
          dueDate: task.dueDate
        }))
      })),
      candidateTasks: input.candidateTasks.map((task) => ({
        taskId: task.id,
        title: task.title,
        priority: task.priority,
        status: task.status,
        estimatedMinutes: task.estimatedMinutes,
        dueDate: task.dueDate,
        project: {
          id: task.project.id,
          name: task.project.name,
          type: task.project.type,
          progress: task.project.progress,
          priority: task.project.priority,
          deadline: task.project.deadline,
          currentStage: task.project.currentStage,
          risk: task.project.risk
        }
      }))
    };

    const output = await callLlmJson<LlmDailyPlanOutput>({
      setting: this.setting,
      maxTokens: 4096,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: `请基于以下输入生成今日待办时间轴：\n${JSON.stringify(payload)}` }
      ]
    });

    return normalizeDailyPlanOutput(output, input);
  }
}

export async function generateDailyPlanWithSetting(
  input: GenerateDailyPlanInput,
  setting: AiSetting
): Promise<DailyPlanGenerationResult> {
  if (isRealLlmEnabled(setting)) {
    const service = new ConfiguredLLMService(setting);
    return {
      output: await service.generateDailyPlan(input),
      model: setting.model,
      provider: setting.providerName,
      usedRealLlm: true
    };
  }

  const service = new MockLLMService();
  return {
    output: await service.generateDailyPlan(input),
    model: "mock-priority-planner-v1",
    provider: "Mock LLM",
    usedRealLlm: false
  };
}

export const llmService: LLMService = new MockLLMService();
