"use client";

import type { DailyPlanItem, Project, Task, TaskPriority, TaskStatus } from "@prisma/client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Clock3, Loader2, Pencil, Save, X } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { priorityClassName, taskStatusLabel } from "@/lib/labels";
import { cn } from "@/lib/utils";

export type TaskWithProject = Task & {
  project: Project;
};

export type PlanItemWithTask = DailyPlanItem & {
  task: TaskWithProject;
};

type TaskEditForm = {
  startTime: string;
  endTime: string;
  title: string;
  priority: TaskPriority;
  status: TaskStatus;
  estimatedMinutes: string;
  note: string;
};

const priorities: TaskPriority[] = ["P0", "P1", "P2", "P3"];
const statuses: Array<{ value: TaskStatus; label: string }> = [
  { value: "TODO", label: "未开始" },
  { value: "DOING", label: "进行中" },
  { value: "DONE", label: "已完成" },
  { value: "DEFERRED", label: "延期" }
];

const inputClassName =
  "h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-950 outline-none transition focus:border-blue-300 focus:ring-2 focus:ring-blue-100";

const textareaClassName =
  "min-h-20 w-full resize-none rounded-md border border-slate-200 bg-white px-3 py-2 text-sm text-slate-950 outline-none transition focus:border-blue-300 focus:ring-2 focus:ring-blue-100";

function createForm(item: PlanItemWithTask): TaskEditForm {
  return {
    startTime: item.startTime,
    endTime: item.endTime,
    title: item.task.title,
    priority: item.task.priority,
    status: item.task.status,
    estimatedMinutes: String(item.task.estimatedMinutes),
    note: item.note ?? ""
  };
}

export function TaskCard({
  item,
  className
}: {
  item: PlanItemWithTask;
  className?: string;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<TaskEditForm>(() => createForm(item));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function update<K extends keyof TaskEditForm>(key: K, value: TaskEditForm[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function startEditing() {
    setForm(createForm(item));
    setError(null);
    setEditing(true);
  }

  async function handleSave() {
    if (!form.title.trim()) {
      setError("任务内容不能为空");
      return;
    }

    setSaving(true);
    setError(null);

    try {
      const response = await fetch("/api/daily-plan/items", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          id: item.id,
          startTime: form.startTime,
          endTime: form.endTime,
          title: form.title.trim(),
          priority: form.priority,
          status: form.status,
          estimatedMinutes: form.estimatedMinutes,
          note: form.note
        })
      });

      if (!response.ok) {
        const data = await response.json().catch(() => null);
        throw new Error(data?.error ?? "保存今日任务失败");
      }

      setEditing(false);
      router.refresh();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "保存今日任务失败");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className={cn("rounded-md border border-slate-200 bg-white p-4 shadow-soft", className)}>
      <div className="flex items-start gap-3">
        <div className="mt-1 h-12 w-1 rounded-full" style={{ backgroundColor: item.task.project.color }} />
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-xs font-semibold text-slate-500">
                  {item.startTime}-{item.endTime}
                </span>
                <Badge className={priorityClassName[item.task.priority]}>{item.task.priority}</Badge>
                <Badge
                  className="border-transparent"
                  style={{
                    backgroundColor: `${item.task.project.color}14`,
                    color: item.task.project.color
                  }}
                >
                  {item.task.project.name}
                </Badge>
              </div>
              <h3 className="mt-2 text-sm font-semibold text-slate-950">{item.task.title}</h3>
            </div>

            <button
              type="button"
              aria-label="编辑今日任务"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-slate-200 text-slate-500 hover:bg-slate-50 hover:text-slate-950"
              onClick={editing ? () => setEditing(false) : startEditing}
            >
              {editing ? <X className="h-4 w-4" /> : <Pencil className="h-4 w-4" />}
            </button>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-3 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1">
              <Clock3 className="h-3.5 w-3.5" />
              预计 {item.task.estimatedMinutes} 分钟
            </span>
            <span>状态：{taskStatusLabel[item.task.status]}</span>
            <span>来源：{item.source === "AI" ? "AI" : "手动"}</span>
          </div>

          {item.note ? (
            <div className="mt-3 rounded-md bg-slate-50 px-3 py-2 text-xs text-slate-600">{item.note}</div>
          ) : null}

          {editing ? (
            <div className="mt-4 rounded-md border border-slate-200 bg-slate-50 p-3">
              <div className="grid gap-3 md:grid-cols-[120px_120px_1fr]">
                <label className="block text-xs font-semibold text-slate-500">
                  开始时间
                  <input
                    className={cn(inputClassName, "mt-1")}
                    type="time"
                    value={form.startTime}
                    onChange={(event) => update("startTime", event.target.value)}
                  />
                </label>
                <label className="block text-xs font-semibold text-slate-500">
                  结束时间
                  <input
                    className={cn(inputClassName, "mt-1")}
                    type="time"
                    value={form.endTime}
                    onChange={(event) => update("endTime", event.target.value)}
                  />
                </label>
                <label className="block text-xs font-semibold text-slate-500">
                  任务内容
                  <input
                    className={cn(inputClassName, "mt-1")}
                    value={form.title}
                    onChange={(event) => update("title", event.target.value)}
                  />
                </label>
              </div>

              <div className="mt-3 grid gap-3 sm:grid-cols-3">
                <label className="block text-xs font-semibold text-slate-500">
                  优先级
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
                <label className="block text-xs font-semibold text-slate-500">
                  预计耗时
                  <input
                    className={cn(inputClassName, "mt-1")}
                    type="number"
                    min="5"
                    step="5"
                    value={form.estimatedMinutes}
                    onChange={(event) => update("estimatedMinutes", event.target.value)}
                  />
                </label>
                <label className="block text-xs font-semibold text-slate-500">
                  状态
                  <select
                    className={cn(inputClassName, "mt-1")}
                    value={form.status}
                    onChange={(event) => update("status", event.target.value as TaskStatus)}
                  >
                    {statuses.map((status) => (
                      <option key={status.value} value={status.value}>
                        {status.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <label className="mt-3 block text-xs font-semibold text-slate-500">
                备注 / AI 推荐理由
                <textarea
                  className={cn(textareaClassName, "mt-1")}
                  value={form.note}
                  onChange={(event) => update("note", event.target.value)}
                />
              </label>

              {error ? (
                <div className="mt-3 rounded-md bg-red-50 px-3 py-2 text-xs font-medium text-red-700">{error}</div>
              ) : null}

              <div className="mt-3 flex justify-end gap-2">
                <Button type="button" variant="secondary" size="sm" onClick={() => setEditing(false)} disabled={saving}>
                  取消
                </Button>
                <Button type="button" size="sm" onClick={handleSave} disabled={saving}>
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                  保存
                </Button>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
