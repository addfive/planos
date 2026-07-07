"use client";

import type { Project, Task, TaskPriority } from "@prisma/client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  Loader2,
  Pencil,
  Plus,
  Save,
  Trash2,
  Workflow,
  X
} from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Progress } from "@/components/ui/Progress";
import { formatDateLabel } from "@/lib/date";
import { priorityClassName, projectStatusLabel, projectTypeLabel, taskStatusLabel } from "@/lib/labels";
import {
  getActiveStageIndex,
  getCurrentStagePlanItem,
  normalizeProjectStagePlan,
  type ProjectStagePlanItem
} from "@/lib/project-stages";
import { cn } from "@/lib/utils";

type ProjectWithTasks = Project & { tasks: Task[] };
type ProjectEditForm = {
  name: string;
  type: "WORK" | "STUDY";
  status: "ACTIVE" | "PAUSED" | "COMPLETED";
  priority: TaskPriority;
  deadline: string;
  progress: string;
  currentStage: string;
  stagePlan: ProjectStagePlanItem[];
  description: string;
  risk: string;
  color: string;
};

const priorities: TaskPriority[] = ["P0", "P1", "P2", "P3"];
const colors = ["#2563EB", "#059669", "#7C3AED", "#EA580C", "#0F766E", "#DB2777"];

type StageStep = {
  label: string;
  description: string;
};

const workStageSteps: StageStep[] = [
  { label: "目标澄清", description: "定义边界和交付标准" },
  { label: "方案设计", description: "拆解路径和关键依赖" },
  { label: "执行推进", description: "完成核心任务和产出" },
  { label: "联调验收", description: "检查质量并处理问题" },
  { label: "复盘归档", description: "沉淀经验和后续动作" }
];

const studyStageSteps: StageStep[] = [
  { label: "目标澄清", description: "明确学习范围和验收标准" },
  { label: "知识输入", description: "阅读课程和建立笔记" },
  { label: "刻意练习", description: "完成练习并修正弱点" },
  { label: "输出应用", description: "形成作品或讲解输出" },
  { label: "复盘巩固", description: "总结错题和明日重点" }
];

const inputClassName =
  "h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-950 outline-none transition placeholder:text-slate-400 focus:border-blue-300 focus:ring-2 focus:ring-blue-100";

const textareaClassName =
  "min-h-20 w-full resize-none rounded-md border border-slate-200 bg-white px-3 py-2 text-sm text-slate-950 outline-none transition placeholder:text-slate-400 focus:border-blue-300 focus:ring-2 focus:ring-blue-100";

function dateToInputValue(value?: Date | string | null) {
  if (!value) return "";
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return "";
  return date.toISOString().slice(0, 10);
}

function getBaseStageSteps(type: ProjectEditForm["type"]) {
  return type === "STUDY" ? studyStageSteps : workStageSteps;
}

function normalizeStageLabel(stage: string) {
  return stage.trim().replace(/\s+/g, "");
}

function getProgressNumber(progress: number | string) {
  return Math.min(100, Math.max(0, Number(progress || 0)));
}

function getStageFlow(type: ProjectEditForm["type"], currentStage: string, progress: number | string) {
  const baseSteps = getBaseStageSteps(type);
  const normalizedCurrent = normalizeStageLabel(currentStage);

  if (!normalizedCurrent) {
    return { steps: baseSteps, activeIndex: -1 };
  }

  const exactIndex = baseSteps.findIndex((step) => normalizeStageLabel(step.label) === normalizedCurrent);
  if (exactIndex >= 0) {
    return { steps: baseSteps, activeIndex: exactIndex };
  }

  const inferredIndex = Math.min(
    baseSteps.length - 1,
    Math.max(0, Math.round((getProgressNumber(progress) / 100) * (baseSteps.length - 1)))
  );
  const steps = [...baseSteps];
  steps.splice(inferredIndex, 0, {
    label: currentStage.trim(),
    description: "当前自定义阶段"
  });

  return { steps, activeIndex: inferredIndex };
}

function createForm(project: ProjectWithTasks): ProjectEditForm {
  return {
    name: project.name,
    type: project.type,
    status: project.status,
    priority: project.priority,
    deadline: dateToInputValue(project.deadline),
    progress: String(project.progress),
    currentStage: project.currentStage ?? "",
    stagePlan: normalizeProjectStagePlan(project.stagePlan, {
      type: project.type,
      currentStage: project.currentStage,
      progress: project.progress,
      createdAt: project.createdAt,
      deadline: project.deadline
    }),
    description: project.description ?? "",
    risk: project.risk ?? "",
    color: project.color
  };
}

function StageFlow({
  type,
  currentStage,
  progress,
  color,
  onSelect
}: {
  type: ProjectEditForm["type"];
  currentStage: string;
  progress: string;
  color: string;
  onSelect: (stage: string) => void;
}) {
  const { steps, activeIndex } = getStageFlow(type, currentStage, progress);
  const activeStage = activeIndex >= 0 ? steps[activeIndex] : null;

  return (
    <div className="rounded-md border border-slate-200 bg-slate-50 px-4 py-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          <Workflow className="h-4 w-4" style={{ color }} />
          阶段流程
        </div>
        <div className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600">
          当前：{activeStage?.label ?? (currentStage.trim() || "未设置")}
        </div>
      </div>

      <div className="mt-3 overflow-x-auto pb-1">
        <div className="flex min-w-max items-start">
          {steps.map((step, index) => {
            const isActive = index === activeIndex;
            const isDone = activeIndex >= 0 && index < activeIndex;

            return (
              <div key={`${step.label}-${index}`} className="flex items-start">
                <button
                  type="button"
                  aria-label={`设置阶段为 ${step.label}`}
                  aria-pressed={isActive}
                  className={cn(
                    "group w-32 rounded-md border bg-white p-2.5 text-left transition hover:border-slate-300 hover:shadow-sm",
                    isActive ? "border-slate-300 shadow-sm" : "border-slate-200"
                  )}
                  style={isActive ? { borderColor: color, boxShadow: `0 0 0 2px ${color}1f` } : undefined}
                  onClick={() => onSelect(step.label)}
                >
                  <div className="flex items-center gap-2">
                    <span
                      className={cn(
                        "flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-[11px] font-bold",
                        isActive || isDone ? "text-white" : "border-slate-200 bg-slate-50 text-slate-500"
                      )}
                      style={isActive || isDone ? { borderColor: color, backgroundColor: color } : undefined}
                    >
                      {isDone ? <CheckCircle2 className="h-3.5 w-3.5" /> : index + 1}
                    </span>
                    <span className="truncate text-xs font-semibold text-slate-950">{step.label}</span>
                  </div>
                  <p className="mt-2 line-clamp-2 text-xs leading-5 text-slate-500">{step.description}</p>
                </button>
                {index < steps.length - 1 ? (
                  <div className="flex h-12 w-8 shrink-0 items-center">
                    <span
                      className="h-px w-full bg-slate-200"
                      style={isDone ? { backgroundColor: color } : undefined}
                    />
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function StageScheduleStrip({
  stages,
  currentStage,
  color
}: {
  stages: ProjectStagePlanItem[];
  currentStage: string;
  color: string;
}) {
  const activeIndex = getActiveStageIndex(stages, currentStage);

  return (
    <div className="mt-3 rounded-md border border-slate-100 bg-white px-3 py-2">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="font-semibold text-slate-600">阶段排期</span>
        <span className="text-slate-400">{stages.length} 个阶段</span>
      </div>
      <div className="mt-2 flex gap-2 overflow-x-auto pb-1">
        {stages.map((stage, index) => {
          const isActive = index === activeIndex;
          return (
            <div
              key={`${stage.label}-${index}`}
              className={cn(
                "min-w-32 rounded-md border px-2.5 py-2",
                isActive ? "bg-white shadow-sm" : "border-slate-100 bg-slate-50"
              )}
              style={isActive ? { borderColor: color } : undefined}
            >
              <div className="truncate text-xs font-semibold text-slate-900">{stage.label}</div>
              <div className="mt-1 text-[11px] font-medium text-slate-500">
                {formatDateLabel(stage.startDate)} - {formatDateLabel(stage.endDate)}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function StageFlowWithDates({
  currentStage,
  stagePlan,
  color,
  onSelect,
  onStagePlanChange,
  onCurrentStageChange
}: {
  currentStage: string;
  stagePlan: ProjectStagePlanItem[];
  color: string;
  onSelect: (stage: string) => void;
  onStagePlanChange: (stagePlan: ProjectStagePlanItem[]) => void;
  onCurrentStageChange?: (stage: string) => void;
}) {
  const activeIndex = getActiveStageIndex(stagePlan, currentStage);
  const activeStage = activeIndex >= 0 ? stagePlan[activeIndex] : null;

  function updateStage(index: number, patch: Partial<ProjectStagePlanItem>) {
    const previousStage = stagePlan[index];
    const nextStagePlan = stagePlan.map((stage, stageIndex) => {
      if (stageIndex !== index) return stage;
      const nextStage = { ...stage, ...patch };
      if (nextStage.startDate && nextStage.endDate && nextStage.endDate < nextStage.startDate) {
        if (patch.startDate) nextStage.endDate = nextStage.startDate;
        if (patch.endDate) nextStage.startDate = nextStage.endDate;
      }
      return nextStage;
    });

    onStagePlanChange(nextStagePlan);

    if (patch.label && previousStage && currentStage === previousStage.label) {
      onCurrentStageChange?.(patch.label);
    }
  }

  function addStage() {
    const lastStage = stagePlan[stagePlan.length - 1];
    const startDate = lastStage?.endDate ?? new Date().toISOString().slice(0, 10);
    onStagePlanChange([
      ...stagePlan,
      {
        label: `自定义阶段 ${stagePlan.length + 1}`,
        description: "补充阶段目标、资料范围或验收标准",
        startDate,
        endDate: new Date(new Date(`${startDate}T00:00:00`).getTime() + 6 * 86400000).toISOString().slice(0, 10)
      }
    ]);
  }

  function removeStage(index: number) {
    if (stagePlan.length <= 1) return;
    const removedStage = stagePlan[index];
    const nextStagePlan = stagePlan.filter((_, stageIndex) => stageIndex !== index);
    onStagePlanChange(nextStagePlan);

    if (removedStage && currentStage === removedStage.label) {
      onCurrentStageChange?.(nextStagePlan[0]?.label ?? "");
    }
  }

  return (
    <div className="rounded-md border border-slate-200 bg-slate-50 px-4 py-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
          <Workflow className="h-4 w-4" style={{ color }} />
          阶段流程与日期
        </div>
        <div className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600">
          当前阶段截止：{activeStage ? formatDateLabel(activeStage.endDate) : "未设置"}
        </div>
        <Button type="button" variant="ghost" size="sm" onClick={addStage}>
          <Plus className="h-3.5 w-3.5" />
          添加阶段
        </Button>
      </div>

      <div className="mt-3 overflow-x-auto pb-1">
        <div className="flex min-w-max items-start">
          {stagePlan.map((step, index) => {
            const isActive = index === activeIndex;
            const isDone = activeIndex >= 0 && index < activeIndex;

            return (
              <div key={`${step.label}-${index}`} className="flex items-start">
                <div
                  className={cn(
                    "w-44 rounded-md border bg-white p-2.5 transition",
                    isActive ? "border-slate-300 shadow-sm" : "border-slate-200"
                  )}
                  style={isActive ? { borderColor: color, boxShadow: `0 0 0 2px ${color}1f` } : undefined}
                >
                  <button
                    type="button"
                    aria-label={`设置阶段为 ${step.label}`}
                    aria-pressed={isActive}
                    className="w-full text-left"
                    onClick={() => onSelect(step.label)}
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className={cn(
                          "flex h-6 w-6 shrink-0 items-center justify-center rounded-full border text-[11px] font-bold",
                          isActive || isDone ? "text-white" : "border-slate-200 bg-slate-50 text-slate-500"
                        )}
                        style={isActive || isDone ? { borderColor: color, backgroundColor: color } : undefined}
                      >
                        {isDone ? <CheckCircle2 className="h-3.5 w-3.5" /> : index + 1}
                      </span>
                      <span className="truncate text-xs font-semibold text-slate-950">{step.label}</span>
                    </div>
                    <p className="mt-2 line-clamp-2 text-xs leading-5 text-slate-500">{step.description}</p>
                    <p className="mt-2 text-xs font-medium text-slate-700">
                      {formatDateLabel(step.startDate)} - {formatDateLabel(step.endDate)}
                    </p>
                  </button>
                  <div className="mt-2 space-y-2">
                    <label className="block text-[11px] font-semibold text-slate-500">
                      阶段名称
                      <input
                        className="mt-1 h-8 w-full rounded-md border border-slate-200 bg-white px-2 text-xs text-slate-950 outline-none focus:border-blue-300 focus:ring-2 focus:ring-blue-100"
                        value={step.label}
                        onChange={(event) => updateStage(index, { label: event.target.value })}
                      />
                    </label>
                    <label className="block text-[11px] font-semibold text-slate-500">
                      阶段目标
                      <textarea
                        className="mt-1 min-h-14 w-full resize-none rounded-md border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-950 outline-none focus:border-blue-300 focus:ring-2 focus:ring-blue-100"
                        value={step.description}
                        onChange={(event) => updateStage(index, { description: event.target.value })}
                      />
                    </label>
                  </div>
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    <label className="block text-[11px] font-semibold text-slate-500">
                      开始
                      <input
                        className="mt-1 h-8 w-full rounded-md border border-slate-200 bg-white px-2 text-xs text-slate-950 outline-none focus:border-blue-300 focus:ring-2 focus:ring-blue-100"
                        type="date"
                        value={step.startDate}
                        onChange={(event) => updateStage(index, { startDate: event.target.value })}
                      />
                    </label>
                    <label className="block text-[11px] font-semibold text-slate-500">
                      截止
                      <input
                        className="mt-1 h-8 w-full rounded-md border border-slate-200 bg-white px-2 text-xs text-slate-950 outline-none focus:border-blue-300 focus:ring-2 focus:ring-blue-100"
                        type="date"
                        value={step.endDate}
                        onChange={(event) => updateStage(index, { endDate: event.target.value })}
                      />
                    </label>
                  </div>
                  <button
                    type="button"
                    className="mt-2 flex h-8 w-full items-center justify-center gap-1 rounded-md border border-red-100 text-xs font-medium text-red-500 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40"
                    onClick={() => removeStage(index)}
                    disabled={stagePlan.length <= 1}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    删除阶段
                  </button>
                </div>
                {index < stagePlan.length - 1 ? (
                  <div className="flex h-12 w-8 shrink-0 items-center">
                    <span
                      className="h-px w-full bg-slate-200"
                      style={isDone ? { backgroundColor: color } : undefined}
                    />
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export function ProjectCard({ project, compact = false }: { project: ProjectWithTasks; compact?: boolean }) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<ProjectEditForm>(() => createForm(project));
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const nextTask =
    project.tasks.find((task) => task.status === "DOING") ??
    project.tasks.find((task) => task.status === "TODO") ??
    project.tasks[0];
  const stagePlan = normalizeProjectStagePlan(project.stagePlan, {
    type: project.type,
    currentStage: project.currentStage,
    progress: project.progress,
    createdAt: project.createdAt,
    deadline: project.deadline
  });
  const currentStagePlan = getCurrentStagePlanItem(stagePlan, project.currentStage);

  function update<K extends keyof ProjectEditForm>(key: K, value: ProjectEditForm[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function handleSave() {
    setSaving(true);
    setError(null);

    try {
      const response = await fetch("/api/projects", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          id: project.id,
          name: form.name,
          type: form.type,
          status: form.status,
          priority: form.priority,
          deadline: form.deadline || null,
          progress: form.progress,
          currentStage: form.currentStage,
          stagePlan: form.stagePlan,
          description: form.description,
          risk: form.risk,
          color: form.color
        })
      });

      if (!response.ok) {
        const data = await response.json().catch(() => null);
        throw new Error(data?.error ?? "保存项目失败");
      }

      setEditing(false);
      router.refresh();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "保存项目失败");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    const confirmed = window.confirm(`确定删除「${project.name}」吗？项目下的任务和计划引用也会一起删除。`);
    if (!confirmed) return;

    setDeleting(true);
    setError(null);

    try {
      const response = await fetch(`/api/projects?id=${encodeURIComponent(project.id)}`, { method: "DELETE" });
      if (!response.ok) {
        const data = await response.json().catch(() => null);
        throw new Error(data?.error ?? "删除项目失败");
      }

      router.refresh();
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : "删除项目失败");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <>
      <Card className="overflow-hidden">
        <div className="flex">
          <div className="w-1.5 shrink-0" style={{ backgroundColor: project.color }} />
          <div className="min-w-0 flex-1 p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge
                    className="border-transparent"
                    style={{ backgroundColor: `${project.color}14`, color: project.color }}
                  >
                    {projectTypeLabel[project.type]}
                  </Badge>
                  <Badge className={priorityClassName[project.priority]}>{project.priority}</Badge>
                  <Badge className="border-slate-200 bg-slate-50 text-slate-600">
                    {projectStatusLabel[project.status]}
                  </Badge>
                </div>
                <h3 className="mt-3 truncate text-base font-semibold text-slate-950">{project.name}</h3>
              </div>
              <div className="flex shrink-0 items-start gap-2">
                <div className="text-right text-sm font-bold" style={{ color: project.color }}>
                  {project.progress}%
                </div>
                {!compact ? (
                  <div className="flex gap-1">
                    <button
                      type="button"
                      aria-label="编辑项目"
                      className="flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 text-slate-500 hover:bg-slate-50 hover:text-slate-950"
                      onClick={() => {
                        setForm(createForm(project));
                        setEditing(true);
                      }}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label="删除项目"
                      className="flex h-7 w-7 items-center justify-center rounded-md border border-red-100 text-red-500 hover:bg-red-50"
                      onClick={handleDelete}
                      disabled={deleting}
                    >
                      {deleting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                    </button>
                  </div>
                ) : null}
              </div>
            </div>

            <Progress className="mt-3" value={project.progress} color={project.color} />
            <div className="mt-4 grid gap-2 text-xs text-slate-500 sm:grid-cols-2">
              <span className="flex items-center gap-1.5">
                <CalendarDays className="h-3.5 w-3.5" />
                截止 {formatDateLabel(project.deadline)}
              </span>
              <span className="flex min-w-0 items-center gap-1.5 font-medium text-slate-700">
                <Workflow className="h-3.5 w-3.5 shrink-0" style={{ color: project.color }} />
                <span className="truncate">当前阶段：{project.currentStage ?? "未设置"}</span>
              </span>
            </div>

            {currentStagePlan ? (
              <div className="mt-3 rounded-md border border-slate-100 bg-slate-50 px-3 py-2 text-xs">
                <div className="font-semibold text-slate-700">当前阶段截止：{formatDateLabel(currentStagePlan.endDate)}</div>
                <div className="mt-1 text-slate-500">
                  阶段时间：{formatDateLabel(currentStagePlan.startDate)} - {formatDateLabel(currentStagePlan.endDate)}
                </div>
              </div>
            ) : null}

            {!compact ? <StageScheduleStrip stages={stagePlan} currentStage={project.currentStage ?? ""} color={project.color} /> : null}

            <div className="mt-4 rounded-md border border-slate-100 bg-slate-50 p-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
                <CheckCircle2 className="h-3.5 w-3.5" />
                下一步任务
              </div>
              <div className="mt-2 text-sm font-semibold text-slate-950">{nextTask?.title ?? "暂无任务"}</div>
              {nextTask ? (
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <Badge className={priorityClassName[nextTask.priority]}>{nextTask.priority}</Badge>
                  <span className="text-xs text-slate-500">{nextTask.estimatedMinutes} 分钟</span>
                  <span className="text-xs text-slate-500">{taskStatusLabel[nextTask.status]}</span>
                </div>
              ) : null}
            </div>

            {!compact && project.risk ? (
              <div className="mt-3 flex items-start gap-2 rounded-md border border-orange-200 bg-orange-50 px-3 py-2 text-xs font-medium text-orange-700">
                <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                风险：{project.risk}
              </div>
            ) : null}

            {error ? (
              <div className="mt-3 rounded-md bg-red-50 px-3 py-2 text-xs font-medium text-red-700">{error}</div>
            ) : null}
          </div>
        </div>
      </Card>

      {editing ? (
        <div className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/30 px-4 py-8 backdrop-blur-sm">
          <div className="max-h-[calc(100vh-64px)] w-full max-w-3xl overflow-auto rounded-md border border-slate-200 bg-white shadow-xl">
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-100 bg-white px-5 py-4">
              <div>
                <h2 className="text-base font-semibold text-slate-950">编辑项目</h2>
                <p className="mt-1 text-xs text-slate-500">修改项目内容、截止日期和优先层级。</p>
              </div>
              <button
                type="button"
                aria-label="关闭编辑项目"
                className="flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 text-slate-500 hover:bg-slate-50 hover:text-slate-950"
                onClick={() => setEditing(false)}
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4 p-5">
              <label className="block text-xs font-semibold text-slate-500">
                项目名称
                <input
                  className={cn(inputClassName, "mt-1")}
                  value={form.name}
                  onChange={(event) => update("name", event.target.value)}
                />
              </label>

              <div className="grid gap-3 md:grid-cols-3">
                <label className="block text-xs font-semibold text-slate-500">
                  类型
                  <select
                    className={cn(inputClassName, "mt-1")}
                    value={form.type}
                    onChange={(event) => update("type", event.target.value as ProjectEditForm["type"])}
                  >
                    <option value="WORK">工作项目</option>
                    <option value="STUDY">学习项目</option>
                  </select>
                </label>
                <label className="block text-xs font-semibold text-slate-500">
                  状态
                  <select
                    className={cn(inputClassName, "mt-1")}
                    value={form.status}
                    onChange={(event) => update("status", event.target.value as ProjectEditForm["status"])}
                  >
                    <option value="ACTIVE">进行中</option>
                    <option value="PAUSED">暂停</option>
                    <option value="COMPLETED">已完成</option>
                  </select>
                </label>
                <label className="block text-xs font-semibold text-slate-500">
                  优先层级
                  <select
                    className={cn(inputClassName, "mt-1")}
                    value={form.priority}
                    onChange={(event) => update("priority", event.target.value as TaskPriority)}
                  >
                    {priorities.map((priority) => (
                      <option key={priority} value={priority}>
                        {priority}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="grid gap-3 md:grid-cols-3">
                <label className="block text-xs font-semibold text-slate-500">
                  截止日期
                  <input
                    className={cn(inputClassName, "mt-1")}
                    type="date"
                    value={form.deadline}
                    onChange={(event) => update("deadline", event.target.value)}
                  />
                </label>
                <label className="block text-xs font-semibold text-slate-500">
                  进度
                  <input
                    className={cn(inputClassName, "mt-1")}
                    type="number"
                    min="0"
                    max="100"
                    value={form.progress}
                    onChange={(event) => update("progress", event.target.value)}
                  />
                </label>
                <label className="block text-xs font-semibold text-slate-500">
                  当前阶段
                  <input
                    className={cn(inputClassName, "mt-1")}
                    value={form.currentStage}
                    onChange={(event) => update("currentStage", event.target.value)}
                  />
                </label>
              </div>

              <StageFlowWithDates
                currentStage={form.currentStage}
                stagePlan={form.stagePlan}
                color={form.color}
                onSelect={(stage) => update("currentStage", stage)}
                onStagePlanChange={(nextStagePlan) => update("stagePlan", nextStagePlan)}
                onCurrentStageChange={(stage) => update("currentStage", stage)}
              />

              <label className="block text-xs font-semibold text-slate-500">
                项目描述
                <textarea
                  className={cn(textareaClassName, "mt-1")}
                  value={form.description}
                  onChange={(event) => update("description", event.target.value)}
                />
              </label>

              <label className="block text-xs font-semibold text-slate-500">
                风险提示
                <input
                  className={cn(inputClassName, "mt-1")}
                  value={form.risk}
                  onChange={(event) => update("risk", event.target.value)}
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
                        form.color === color && "ring-2 ring-slate-900 ring-offset-2"
                      )}
                      style={{ backgroundColor: color }}
                      onClick={() => update("color", color)}
                    />
                  ))}
                </div>
              </div>

              {error ? (
                <div className="rounded-md bg-red-50 px-3 py-2 text-sm font-medium text-red-700">{error}</div>
              ) : null}

              <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
                <Button type="button" variant="secondary" onClick={() => setEditing(false)} disabled={saving}>
                  取消
                </Button>
                <Button type="button" onClick={handleSave} disabled={saving || !form.name.trim()}>
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                  保存修改
                </Button>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
