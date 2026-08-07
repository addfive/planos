"use client";

import type { FormEvent } from "react";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, Plus, RotateCcw, Sparkles, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { priorityClassName } from "@/lib/labels";
import { addDaysToDateInput, resolveProjectSchedule, todayDateInput } from "@/lib/project-dates";
import type { ProjectStagePlanItem } from "@/lib/project-stages";
import { cn } from "@/lib/utils";

type ProjectTypeValue = "WORK" | "STUDY";
type PriorityValue = "P0" | "P1" | "P2" | "P3";

type ProjectDraftTask = {
  title: string;
  priority: PriorityValue;
  estimatedMinutes: number;
  dueDate?: string;
  description?: string;
};

type ProjectDraft = {
  name: string;
  type: ProjectTypeValue;
  priority?: PriorityValue;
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
  tasks: ProjectDraftTask[];
  aiProvider?: string;
  aiModel?: string;
  usedRealLlm?: boolean;
};

type ManualProjectForm = {
  name: string;
  type: ProjectTypeValue;
  priority: PriorityValue;
  deadline: string;
  progress: string;
  currentStage: string;
  description: string;
  risk: string;
  color: string;
  taskTitle: string;
  taskPriority: PriorityValue;
  estimatedMinutes: string;
};

const colors = ["#2563EB", "#059669", "#7C3AED", "#EA580C", "#0F766E", "#DB2777"];
const priorities: PriorityValue[] = ["P0", "P1", "P2", "P3"];

function dateAfter(days: number, baseDate = todayDateInput()) {
  return addDaysToDateInput(baseDate, days);
}

const defaultManualForm: ManualProjectForm = {
  name: "",
  type: "WORK",
  priority: "P2",
  deadline: dateAfter(14),
  progress: "0",
  currentStage: "目标澄清",
  description: "",
  risk: "",
  color: colors[0],
  taskTitle: "",
  taskPriority: "P1",
  estimatedMinutes: "45"
};

const inputClassName =
  "h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-950 outline-none transition placeholder:text-slate-400 focus:border-blue-300 focus:ring-2 focus:ring-blue-100";

const textareaClassName =
  "min-h-20 w-full resize-none rounded-md border border-slate-200 bg-white px-3 py-2 text-sm text-slate-950 outline-none transition placeholder:text-slate-400 focus:border-blue-300 focus:ring-2 focus:ring-blue-100";

function typeLabel(type: ProjectTypeValue) {
  return type === "WORK" ? "工作项目" : "学习项目";
}

async function createProject(payload: {
  name: string;
  type: ProjectTypeValue;
  priority?: PriorityValue;
  deadline?: string;
  progress?: number | string;
  currentStage?: string;
  description?: string;
  risk?: string;
  color?: string;
  scheduleBaseDate?: string;
  stagePlan?: ProjectStagePlanItem[];
  userPrompt?: string;
  tasks?: ProjectDraftTask[];
}) {
  const response = await fetch("/api/projects", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload)
  });

  if (!response.ok) {
    const data = await response.json().catch(() => null);
    throw new Error(data?.error ?? "创建项目失败");
  }

  return response.json();
}

export function ProjectCreationPanel({ onCreated }: { onCreated?: () => void }) {
  const router = useRouter();
  const [prompt, setPrompt] = useState(
    "上线个人项目管理工具 MVP，3 周内完成，张三负责前端，我负责产品和后端，需要先做可用版本再做复盘优化"
  );
  const [aiType, setAiType] = useState<ProjectTypeValue>("WORK");
  const [draft, setDraft] = useState<ProjectDraft | null>(null);
  const [manual, setManual] = useState<ManualProjectForm>(defaultManualForm);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleGenerate() {
    setIsGenerating(true);
    setError(null);
    setNotice(null);
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 210_000);

    try {
      const response = await fetch("/api/projects/generate", {
        method: "POST",
        signal: controller.signal,
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ prompt, type: aiType })
      });

      if (!response.ok) {
        const data = await response.json().catch(() => null);
        throw new Error(data?.error ?? "AI 项目草案生成失败");
      }

      setDraft(await response.json());
    } catch (generationError) {
      setError(
        generationError instanceof Error && generationError.name === "AbortError"
          ? "AI 项目生成等待时间过长，请稍后重试或先在 AI 助手中测试模型连接"
          : generationError instanceof Error
            ? generationError.message
            : "AI 项目草案生成失败"
      );
    } finally {
      window.clearTimeout(timer);
      setIsGenerating(false);
    }
  }

  async function handleAcceptDraft() {
    if (!draft) return;
    setIsCreating(true);
    setError(null);

    try {
      await createProject({ ...draft, priority: draft.priority ?? "P2", userPrompt: prompt });
      setNotice("AI 项目草案已加入项目看板");
      setDraft(null);
      router.refresh();
      onCreated?.();
    } catch (creationError) {
      setError(creationError instanceof Error ? creationError.message : "创建项目失败");
    } finally {
      setIsCreating(false);
    }
  }

  async function handleManualSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsCreating(true);
    setError(null);
    setNotice(null);

    const schedule = resolveProjectSchedule({
      name: manual.name,
      description: manual.description
    });

    const tasks = manual.taskTitle.trim()
      ? [
          {
            title: manual.taskTitle.trim(),
            priority: manual.taskPriority,
            estimatedMinutes: Number(manual.estimatedMinutes || 45),
            dueDate: manual.deadline
          }
        ]
      : [];

    try {
      await createProject({
        name: manual.name.trim(),
        type: manual.type,
        priority: manual.priority,
        deadline: manual.deadline,
        progress: manual.progress,
        currentStage: manual.currentStage,
        description: manual.description,
        risk: manual.risk,
        color: manual.color,
        scheduleBaseDate: schedule.baseDate,
        tasks
      });
      setManual({ ...defaultManualForm, deadline: dateAfter(14) });
      setNotice("项目已创建，可在项目看板中查看");
      router.refresh();
      onCreated?.();
    } catch (creationError) {
      setError(creationError instanceof Error ? creationError.message : "创建项目失败");
    } finally {
      setIsCreating(false);
    }
  }

  function updateManual<K extends keyof ManualProjectForm>(key: K, value: ManualProjectForm[K]) {
    setManual((current) => ({ ...current, [key]: value }));
  }

  function updateManualDescription(value: string) {
    setManual((current) => {
      const currentSchedule = resolveProjectSchedule({
        name: current.name,
        description: current.description
      });
      const nextSchedule = resolveProjectSchedule({
        name: current.name,
        description: value
      });
      const currentDefaultDeadline = dateAfter(14, currentSchedule.baseDate);

      return {
        ...current,
        description: value,
        deadline:
          !current.deadline || current.deadline === currentDefaultDeadline
            ? dateAfter(14, nextSchedule.baseDate)
            : current.deadline
      };
    });
  }

  function updateDraft<K extends keyof ProjectDraft>(key: K, value: ProjectDraft[K]) {
    setDraft((current) => (current ? { ...current, [key]: value } : current));
  }

  function updateDraftStage(index: number, patch: Partial<ProjectStagePlanItem>) {
    setDraft((current) => {
      if (!current?.stagePlan) return current;
      const stagePlan = current.stagePlan.map((stage, stageIndex) => {
        if (stageIndex !== index) return stage;
        const nextStage = { ...stage, ...patch };
        if (nextStage.startDate && nextStage.endDate && nextStage.endDate < nextStage.startDate) {
          if (patch.startDate) nextStage.endDate = nextStage.startDate;
          if (patch.endDate) nextStage.startDate = nextStage.endDate;
        }
        return nextStage;
      });
      const previousStage = current.stagePlan[index];
      const nextStage = stagePlan[index];
      const currentStage =
        previousStage && nextStage && current.currentStage === previousStage.label ? nextStage.label : current.currentStage;

      return { ...current, stagePlan, currentStage };
    });
  }

  function addDraftStage() {
    setDraft((current) => {
      if (!current) return current;
      const stagePlan = current.stagePlan ?? [];
      const lastStage = stagePlan[stagePlan.length - 1];
      const startDate = lastStage?.endDate ?? current.scheduleBaseDate ?? todayDateInput();
      const nextStage: ProjectStagePlanItem = {
        label: `自定义阶段 ${stagePlan.length + 1}`,
        description: "补充阶段目标、资料范围或验收标准",
        startDate,
        endDate: addDaysToDateInput(startDate, 6)
      };

      return { ...current, stagePlan: [...stagePlan, nextStage] };
    });
  }

  function removeDraftStage(index: number) {
    setDraft((current) => {
      if (!current?.stagePlan || current.stagePlan.length <= 1) return current;
      const removedStage = current.stagePlan[index];
      const stagePlan = current.stagePlan.filter((_, stageIndex) => stageIndex !== index);
      const currentStage =
        removedStage && current.currentStage === removedStage.label ? stagePlan[0]?.label ?? "" : current.currentStage;

      return { ...current, stagePlan, currentStage };
    });
  }

  return (
    <section className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_420px]">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-blue-600" />
              AI 生成项目
            </CardTitle>
            <p className="mt-1 text-xs text-slate-500">从一个目标生成项目内容、风险和初始任务池。</p>
          </div>
          <Badge className="border-blue-100 bg-blue-50 text-blue-700">LLM 可配置</Badge>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 lg:grid-cols-[1fr_140px_auto]">
            <textarea
              className={cn(textareaClassName, "min-h-16 lg:min-h-9")}
              value={prompt}
              onChange={(event) => setPrompt(event.target.value)}
              placeholder="粘贴项目资料、截止时间、相关人员、交付物；学习项目可写课程/教材/视频链接/考试节点"
            />
            <select
              className={inputClassName}
              value={aiType}
              onChange={(event) => setAiType(event.target.value as ProjectTypeValue)}
            >
              <option value="WORK">工作项目</option>
              <option value="STUDY">学习项目</option>
            </select>
            <Button type="button" onClick={handleGenerate} disabled={isGenerating || !prompt.trim()}>
              {isGenerating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              {isGenerating ? "正在生成..." : "AI 生成"}
            </Button>
          </div>

          {isGenerating ? (
            <div aria-live="polite" className="rounded-md border border-blue-100 bg-blue-50 px-3 py-2 text-sm text-blue-700">
              正在分析资料并生成阶段与任务，复杂项目通常需要 30-90 秒。
            </div>
          ) : null}

          {draft ? (
            <div className="rounded-md border border-slate-200 bg-slate-50 p-4">
              <div className="flex items-start gap-3">
                <div className="mt-1 h-14 w-1.5 rounded-full" style={{ backgroundColor: draft.color }} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge
                      className="border-transparent"
                      style={{ backgroundColor: `${draft.color}14`, color: draft.color }}
                    >
                      {typeLabel(draft.type)}
                    </Badge>
                    <Badge className={priorityClassName[draft.priority ?? "P2"]}>{draft.priority ?? "P2"}</Badge>
                    <Badge className="border-slate-200 bg-white text-slate-600">草案</Badge>
                    <Badge className="border-violet-100 bg-violet-50 text-violet-700">
                      {draft.usedRealLlm ? draft.aiModel ?? draft.aiProvider ?? "真实 LLM" : "Mock 回退"}
                    </Badge>
                    <span className="text-xs text-slate-500">截止 {draft.deadline}</span>
                  </div>

                  <div className="mt-4 grid gap-3 md:grid-cols-[1.2fr_140px_120px]">
                    <label className="block text-xs font-semibold text-slate-500">
                      项目名称
                      <input
                        className={cn(inputClassName, "mt-1")}
                        value={draft.name}
                        onChange={(event) => updateDraft("name", event.target.value)}
                      />
                    </label>
                    <label className="block text-xs font-semibold text-slate-500">
                      截止日期
                      <input
                        className={cn(inputClassName, "mt-1")}
                        type="date"
                        value={draft.deadline}
                        onChange={(event) => updateDraft("deadline", event.target.value)}
                      />
                    </label>
                    <label className="block text-xs font-semibold text-slate-500">
                      优先级
                      <select
                        className={cn(inputClassName, "mt-1")}
                        value={draft.priority ?? "P2"}
                        onChange={(event) => updateDraft("priority", event.target.value as PriorityValue)}
                      >
                        {priorities.map((priority) => (
                          <option key={priority} value={priority}>
                            {priority}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  <label className="mt-3 block text-xs font-semibold text-slate-500">
                    项目目标与资料摘要
                    <textarea
                      className={cn(textareaClassName, "mt-1")}
                      value={draft.description}
                      onChange={(event) => updateDraft("description", event.target.value)}
                    />
                  </label>

                  <div className="mt-3 grid gap-3 md:grid-cols-[1fr_1fr_120px]">
                    <label className="block text-xs font-semibold text-slate-500">
                      当前阶段
                      <input
                        className={cn(inputClassName, "mt-1")}
                        value={draft.currentStage}
                        onChange={(event) => updateDraft("currentStage", event.target.value)}
                      />
                    </label>
                    <label className="block text-xs font-semibold text-slate-500">
                      风险提示
                      <input
                        className={cn(inputClassName, "mt-1")}
                        value={draft.risk}
                        onChange={(event) => updateDraft("risk", event.target.value)}
                      />
                    </label>
                    <label className="block text-xs font-semibold text-slate-500">
                      进度
                      <input
                        className={cn(inputClassName, "mt-1")}
                        type="number"
                        min="0"
                        max="100"
                        value={draft.progress}
                        onChange={(event) => updateDraft("progress", Number(event.target.value))}
                      />
                    </label>
                  </div>

                  <div className="mt-4">
                    <div className="text-xs font-semibold text-slate-500">AI 推荐理由</div>
                    <p className="mt-1 text-sm leading-6 text-slate-600">{draft.recommendationReason}</p>
                  </div>

                  {draft.stagePlan?.length ? (
                    <div className="mt-4 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <div className="text-xs font-semibold text-slate-500">阶段排期</div>
                        <Button type="button" variant="ghost" size="sm" onClick={addDraftStage}>
                          <Plus className="h-3.5 w-3.5" />
                          添加阶段
                        </Button>
                      </div>
                      <div className="grid gap-2">
                        {draft.stagePlan.map((stage, index) => (
                          <div
                            key={`${stage.label}-${stage.startDate}-${stage.endDate}`}
                            className="rounded-md border border-slate-100 bg-white px-3 py-2"
                          >
                            <div className="grid gap-2 lg:grid-cols-[1fr_140px_140px_auto]">
                              <label className="block text-[11px] font-semibold text-slate-500">
                                阶段名称
                                <input
                                  className={cn(inputClassName, "mt-1 h-8")}
                                  value={stage.label}
                                  onChange={(event) => updateDraftStage(index, { label: event.target.value })}
                                />
                              </label>
                              <label className="block text-[11px] font-semibold text-slate-500">
                                开始
                                <input
                                  className={cn(inputClassName, "mt-1 h-8")}
                                  type="date"
                                  value={stage.startDate}
                                  onChange={(event) => updateDraftStage(index, { startDate: event.target.value })}
                                />
                              </label>
                              <label className="block text-[11px] font-semibold text-slate-500">
                                截止
                                <input
                                  className={cn(inputClassName, "mt-1 h-8")}
                                  type="date"
                                  value={stage.endDate}
                                  onChange={(event) => updateDraftStage(index, { endDate: event.target.value })}
                                />
                              </label>
                              <div className="flex items-end">
                                <button
                                  type="button"
                                  aria-label={`删除阶段 ${stage.label}`}
                                  className="flex h-8 w-8 items-center justify-center rounded-md border border-red-100 text-red-500 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40"
                                  onClick={() => removeDraftStage(index)}
                                  disabled={(draft.stagePlan?.length ?? 0) <= 1}
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>
                            <label className="mt-2 block text-[11px] font-semibold text-slate-500">
                              阶段目标
                              <textarea
                                className={cn(textareaClassName, "mt-1 min-h-14")}
                                value={stage.description}
                                onChange={(event) => updateDraftStage(index, { description: event.target.value })}
                              />
                            </label>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : null}

                  <div className="mt-4 space-y-2">
                    <div className="text-xs font-semibold text-slate-500">初始任务池</div>
                    {draft.tasks.map((task) => (
                      <div
                        key={`${task.title}-${task.priority}`}
                        className="flex flex-wrap items-center gap-2 rounded-md bg-white px-3 py-2 text-sm"
                      >
                        <Badge className={priorityClassName[task.priority]}>{task.priority}</Badge>
                        <span className="font-medium text-slate-900">{task.title}</span>
                        <span className="text-xs text-slate-500">{task.estimatedMinutes} 分钟</span>
                        <span className="text-xs text-slate-500">截止 {task.dueDate}</span>
                      </div>
                    ))}
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap gap-2">
                      {draft.adjustableFields.map((field) => (
                        <Badge key={field} className="border-slate-200 bg-white text-slate-600">
                          可调整：{field}
                        </Badge>
                      ))}
                    </div>
                    <div className="flex gap-2">
                      <Button type="button" variant="secondary" onClick={handleGenerate} disabled={isGenerating}>
                        <RotateCcw className="h-4 w-4" />
                        换一版
                      </Button>
                      <Button type="button" onClick={handleAcceptDraft} disabled={isCreating}>
                        {isCreating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                        采纳为项目
                      </Button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-md border border-dashed border-slate-200 bg-slate-50 px-4 py-6 text-sm text-slate-500">
              输入一个长期目标后点击“AI 生成”，这里会出现可采纳的项目草案、推荐理由和初始任务。
            </div>
          )}

          {(notice || error) ? (
            <div
              className={cn(
                "rounded-md px-3 py-2 text-sm font-medium",
                error ? "bg-red-50 text-red-700" : "bg-emerald-50 text-emerald-700"
              )}
            >
              {error ?? notice}
            </div>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Plus className="h-4 w-4 text-slate-700" />
            自主创建项目
          </CardTitle>
          <p className="mt-1 text-xs text-slate-500">手动录入项目，并可同步创建第一条下一步任务。</p>
        </CardHeader>
        <CardContent>
          <form className="space-y-3" onSubmit={handleManualSubmit}>
            <label className="block text-xs font-semibold text-slate-500">
              项目名称
              <input
                className={cn(inputClassName, "mt-1")}
                value={manual.name}
                onChange={(event) => updateManual("name", event.target.value)}
                placeholder="例如：个人网站改版"
                required
              />
            </label>

            <div className="grid grid-cols-2 gap-3">
              <label className="block text-xs font-semibold text-slate-500">
                类型
                <select
                  className={cn(inputClassName, "mt-1")}
                  value={manual.type}
                  onChange={(event) => updateManual("type", event.target.value as ProjectTypeValue)}
                >
                  <option value="WORK">工作项目</option>
                  <option value="STUDY">学习项目</option>
                </select>
              </label>
              <label className="block text-xs font-semibold text-slate-500">
                优先级
                <select
                  className={cn(inputClassName, "mt-1")}
                  value={manual.priority}
                  onChange={(event) => updateManual("priority", event.target.value as PriorityValue)}
                >
                  {priorities.map((priority) => (
                    <option key={priority} value={priority}>
                      {priority}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="block text-xs font-semibold text-slate-500">
                截止日期
                <input
                  className={cn(inputClassName, "mt-1")}
                  type="date"
                  value={manual.deadline}
                  onChange={(event) => updateManual("deadline", event.target.value)}
                />
              </label>
              <label className="block text-xs font-semibold text-slate-500">
                进度
                <input
                  className={cn(inputClassName, "mt-1")}
                  type="number"
                  min="0"
                  max="100"
                  value={manual.progress}
                  onChange={(event) => updateManual("progress", event.target.value)}
                />
              </label>
            </div>

            <label className="block text-xs font-semibold text-slate-500">
              当前阶段
              <input
                className={cn(inputClassName, "mt-1")}
                value={manual.currentStage}
                onChange={(event) => updateManual("currentStage", event.target.value)}
              />
            </label>

            <label className="block text-xs font-semibold text-slate-500">
              项目描述
              <textarea
                className={cn(textareaClassName, "mt-1")}
                value={manual.description}
                onChange={(event) => updateManualDescription(event.target.value)}
                placeholder="这个项目要达成什么长期目标？"
              />
            </label>

            <label className="block text-xs font-semibold text-slate-500">
              风险提示
              <input
                className={cn(inputClassName, "mt-1")}
                value={manual.risk}
                onChange={(event) => updateManual("risk", event.target.value)}
                placeholder="例如：缺少清晰验收标准"
              />
            </label>

            <div>
              <div className="text-xs font-semibold text-slate-500">项目色标</div>
              <div className="mt-2 flex flex-wrap gap-2">
                {colors.map((color) => (
                  <button
                    key={color}
                    type="button"
                    aria-label={`选择色标 ${color}`}
                    className={cn(
                      "h-7 w-7 rounded-md border border-slate-200",
                      manual.color === color && "ring-2 ring-slate-900 ring-offset-2"
                    )}
                    style={{ backgroundColor: color }}
                    onClick={() => updateManual("color", color)}
                  />
                ))}
              </div>
            </div>

            <div className="rounded-md border border-slate-100 bg-slate-50 p-3">
              <div className="text-xs font-semibold text-slate-500">第一条下一步任务</div>
              <input
                className={cn(inputClassName, "mt-2")}
                value={manual.taskTitle}
                onChange={(event) => updateManual("taskTitle", event.target.value)}
                placeholder="例如：整理需求清单"
              />
              <div className="mt-2 grid grid-cols-2 gap-2">
                <select
                  className={inputClassName}
                  value={manual.taskPriority}
                  onChange={(event) => updateManual("taskPriority", event.target.value as PriorityValue)}
                >
                  {priorities.map((priority) => (
                    <option key={priority} value={priority}>
                      {priority}
                    </option>
                  ))}
                </select>
                <input
                  className={inputClassName}
                  type="number"
                  min="15"
                  step="5"
                  value={manual.estimatedMinutes}
                  onChange={(event) => updateManual("estimatedMinutes", event.target.value)}
                />
              </div>
            </div>

            <Button className="w-full" type="submit" disabled={isCreating || !manual.name.trim()}>
              {isCreating ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
              创建项目
            </Button>
          </form>
        </CardContent>
      </Card>
    </section>
  );
}
