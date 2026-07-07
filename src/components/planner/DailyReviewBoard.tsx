"use client";

import type { DailyPlan, TaskStatus } from "@prisma/client";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { BookOpen, BriefcaseBusiness, CheckCircle2, Loader2, MessageSquareText, Sparkles } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { priorityClassName, taskStatusLabel } from "@/lib/labels";
import { cn } from "@/lib/utils";
import type { PlanItemWithTask } from "@/components/planner/TaskCard";

type ReviewPlan = DailyPlan & {
  items: PlanItemWithTask[];
};

type ReviewItemForm = {
  id: string;
  reviewStatus: TaskStatus;
  actualMinutes: string;
  completionNote: string;
  newSituation: string;
};

type ReviewReport = {
  reviewSummary: string;
  workReviewSummary: string;
  studyReviewSummary: string;
  tomorrowSuggestion: string;
  completedItems?: string[];
  deferredItems?: string[];
  newFindings?: string[];
};

const statuses: Array<{ value: TaskStatus; label: string }> = [
  { value: "DONE", label: "已完成" },
  { value: "DOING", label: "进行中" },
  { value: "DEFERRED", label: "延期" },
  { value: "TODO", label: "未开始" }
];

const inputClassName =
  "h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-950 outline-none transition focus:border-blue-300 focus:ring-2 focus:ring-blue-100";

const textareaClassName =
  "min-h-20 w-full resize-none rounded-md border border-slate-200 bg-white px-3 py-2 text-sm text-slate-950 outline-none transition placeholder:text-slate-400 focus:border-blue-300 focus:ring-2 focus:ring-blue-100";

function createForms(plan: ReviewPlan): ReviewItemForm[] {
  return plan.items.map((item) => ({
    id: item.id,
    reviewStatus: item.reviewStatus ?? item.task.status,
    actualMinutes: String(item.actualMinutes ?? item.task.estimatedMinutes),
    completionNote: item.completionNote ?? "",
    newSituation: item.newSituation ?? ""
  }));
}

function statusClassName(status: TaskStatus) {
  const classes: Record<TaskStatus, string> = {
    DONE: "border-emerald-200 bg-emerald-50 text-emerald-700",
    DOING: "border-blue-200 bg-blue-50 text-blue-700",
    DEFERRED: "border-orange-200 bg-orange-50 text-orange-700",
    TODO: "border-slate-200 bg-slate-50 text-slate-600"
  };
  return classes[status];
}

function initialReport(plan: ReviewPlan): ReviewReport | null {
  if (!plan.reviewSummary && !plan.workReviewSummary && !plan.studyReviewSummary) return null;

  return {
    reviewSummary: plan.reviewSummary ?? "",
    workReviewSummary: plan.workReviewSummary ?? "",
    studyReviewSummary: plan.studyReviewSummary ?? "",
    tomorrowSuggestion: plan.tomorrowSuggestion ?? ""
  };
}

function ReportCard({
  report,
  aiMeta
}: {
  report: ReviewReport;
  aiMeta?: { provider?: string; model?: string; fallbackReason?: string };
}) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-3">
        <CardTitle className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-violet-600" />
          AI 总结报告
        </CardTitle>
        {aiMeta?.provider ? (
          <Badge className="border-violet-100 bg-violet-50 text-violet-700">{aiMeta.model ?? aiMeta.provider}</Badge>
        ) : null}
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="rounded-md border border-slate-100 bg-slate-50 px-3 py-2">
          <div className="text-xs font-semibold text-slate-500">今日总体总结</div>
          <p className="mt-1 text-sm leading-6 text-slate-700">{report.reviewSummary || "暂无总结"}</p>
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          <div className="rounded-md border border-slate-100 bg-white px-3 py-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
              <BriefcaseBusiness className="h-3.5 w-3.5" />
              工作事项
            </div>
            <p className="mt-2 text-sm leading-6 text-slate-700">{report.workReviewSummary || "暂无工作事项回顾"}</p>
          </div>
          <div className="rounded-md border border-slate-100 bg-white px-3 py-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
              <BookOpen className="h-3.5 w-3.5" />
              学习内容
            </div>
            <p className="mt-2 text-sm leading-6 text-slate-700">{report.studyReviewSummary || "暂无学习内容回顾"}</p>
          </div>
        </div>

        <div className="rounded-md border border-blue-100 bg-blue-50 px-3 py-2">
          <div className="text-xs font-semibold text-blue-700">AI 明日建议</div>
          <p className="mt-1 text-sm leading-6 text-blue-900">{report.tomorrowSuggestion || "暂无明日建议"}</p>
        </div>

        {(report.completedItems?.length || report.deferredItems?.length || report.newFindings?.length) ? (
          <div className="grid gap-3 md:grid-cols-3">
            <div className="rounded-md bg-emerald-50 px-3 py-2">
              <div className="text-xs font-semibold text-emerald-700">完成事项</div>
              <div className="mt-2 space-y-1 text-xs text-emerald-900">
                {(report.completedItems ?? []).slice(0, 5).map((item) => (
                  <div key={item}>{item}</div>
                ))}
              </div>
            </div>
            <div className="rounded-md bg-orange-50 px-3 py-2">
              <div className="text-xs font-semibold text-orange-700">延期事项</div>
              <div className="mt-2 space-y-1 text-xs text-orange-900">
                {(report.deferredItems ?? []).slice(0, 5).map((item) => (
                  <div key={item}>{item}</div>
                ))}
              </div>
            </div>
            <div className="rounded-md bg-slate-50 px-3 py-2">
              <div className="text-xs font-semibold text-slate-600">新情况</div>
              <div className="mt-2 space-y-1 text-xs text-slate-700">
                {(report.newFindings ?? []).slice(0, 5).map((item) => (
                  <div key={item}>{item}</div>
                ))}
              </div>
            </div>
          </div>
        ) : null}

        {aiMeta?.fallbackReason ? (
          <div className="rounded-md bg-amber-50 px-3 py-2 text-xs font-medium text-amber-700">
            真实 LLM 总结未完成：{aiMeta.fallbackReason.slice(0, 180)}。已使用本地规则生成报告。
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}

export function DailyReviewBoard({ plan, date }: { plan: ReviewPlan; date: string }) {
  const router = useRouter();
  const [items, setItems] = useState<ReviewItemForm[]>(() => createForms(plan));
  const [reviewNotes, setReviewNotes] = useState(plan.reviewNotes ?? "");
  const [reviewNewSituation, setReviewNewSituation] = useState(plan.reviewNewSituation ?? "");
  const [report, setReport] = useState<ReviewReport | null>(() => initialReport(plan));
  const [aiMeta, setAiMeta] = useState<{ provider?: string; model?: string; fallbackReason?: string }>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const stats = useMemo(() => {
    const completed = items.filter((item) => item.reviewStatus === "DONE").length;
    const deferred = items.filter((item) => item.reviewStatus === "DEFERRED" || item.reviewStatus === "TODO").length;
    const actualMinutes = items.reduce((sum, item) => sum + Number(item.actualMinutes || 0), 0);
    const workCount = plan.items.filter((item) => item.task.project.type === "WORK").length;
    const studyCount = plan.items.filter((item) => item.task.project.type === "STUDY").length;

    return { completed, deferred, actualMinutes, workCount, studyCount };
  }, [items, plan.items]);

  function updateItem<K extends keyof ReviewItemForm>(id: string, key: K, value: ReviewItemForm[K]) {
    setItems((current) => current.map((item) => (item.id === id ? { ...item, [key]: value } : item)));
  }

  async function submitReview() {
    setSaving(true);
    setError(null);

    try {
      const response = await fetch("/api/daily-review", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          date,
          reviewNotes,
          reviewNewSituation,
          items
        })
      });

      const data = await response.json().catch(() => null);
      if (!response.ok) throw new Error(data?.error ?? "每日回顾提交失败");

      setReport(data.report);
      setAiMeta({
        provider: data.aiProvider,
        model: data.aiModel,
        fallbackReason: data.fallbackReason
      });
      router.refresh();
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "每日回顾提交失败");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <section className="grid gap-4 lg:grid-cols-4">
        <div className="rounded-md border border-slate-200 bg-white px-4 py-3 shadow-soft">
          <div className="text-xs font-semibold text-slate-500">计划任务</div>
          <div className="mt-2 text-2xl font-bold text-slate-950">{items.length}</div>
        </div>
        <div className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-3">
          <div className="text-xs font-semibold text-emerald-700">已完成</div>
          <div className="mt-2 text-2xl font-bold text-emerald-900">{stats.completed}</div>
        </div>
        <div className="rounded-md border border-orange-200 bg-orange-50 px-4 py-3">
          <div className="text-xs font-semibold text-orange-700">延期/未开始</div>
          <div className="mt-2 text-2xl font-bold text-orange-900">{stats.deferred}</div>
        </div>
        <div className="rounded-md border border-blue-200 bg-blue-50 px-4 py-3">
          <div className="text-xs font-semibold text-blue-700">实际投入</div>
          <div className="mt-2 text-2xl font-bold text-blue-900">{Math.round(stats.actualMinutes / 60)}h</div>
        </div>
      </section>

      <section className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-3">
            <div>
              <CardTitle>任务核对</CardTitle>
              <p className="mt-1 text-xs text-slate-500">
                工作 {stats.workCount} 项 · 学习 {stats.studyCount} 项 · 核对后生成今日报告
              </p>
            </div>
            <Badge
              className={
                plan.status === "REVIEWED"
                  ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                  : "border-slate-200 bg-slate-50 text-slate-600"
              }
            >
              {plan.status === "REVIEWED" ? "已回顾" : "待回顾"}
            </Badge>
          </CardHeader>
          <CardContent className="space-y-4">
            {plan.items.map((item) => {
              const form = items.find((entry) => entry.id === item.id);
              if (!form) return null;

              return (
                <div key={item.id} className="rounded-md border border-slate-200 bg-white p-4">
                  <div className="flex items-start gap-3">
                    <div className="mt-1 h-12 w-1 rounded-full" style={{ backgroundColor: item.task.project.color }} />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-slate-500">
                          {item.startTime}-{item.endTime}
                        </span>
                        <Badge className={priorityClassName[item.task.priority]}>{item.task.priority}</Badge>
                        <Badge className={statusClassName(form.reviewStatus)}>{taskStatusLabel[form.reviewStatus]}</Badge>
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
                      <p className="mt-1 text-xs text-slate-500">
                        预计 {item.task.estimatedMinutes} 分钟 · {item.task.project.type === "WORK" ? "工作事项" : "学习内容"}
                      </p>

                      <div className="mt-4 grid gap-3 md:grid-cols-[140px_120px_1fr]">
                        <label className="block text-xs font-semibold text-slate-500">
                          完成情况
                          <select
                            className={cn(inputClassName, "mt-1")}
                            value={form.reviewStatus}
                            onChange={(event) => updateItem(item.id, "reviewStatus", event.target.value as TaskStatus)}
                          >
                            {statuses.map((status) => (
                              <option key={status.value} value={status.value}>
                                {status.label}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label className="block text-xs font-semibold text-slate-500">
                          实际耗时
                          <input
                            className={cn(inputClassName, "mt-1")}
                            type="number"
                            min="0"
                            step="5"
                            value={form.actualMinutes}
                            onChange={(event) => updateItem(item.id, "actualMinutes", event.target.value)}
                          />
                        </label>
                        <label className="block text-xs font-semibold text-slate-500">
                          完成备注
                          <input
                            className={cn(inputClassName, "mt-1")}
                            value={form.completionNote}
                            onChange={(event) => updateItem(item.id, "completionNote", event.target.value)}
                            placeholder="完成产出、阻塞原因或质量情况"
                          />
                        </label>
                      </div>

                      <label className="mt-3 block text-xs font-semibold text-slate-500">
                        新情况
                        <textarea
                          className={cn(textareaClassName, "mt-1 min-h-16")}
                          value={form.newSituation}
                          onChange={(event) => updateItem(item.id, "newSituation", event.target.value)}
                          placeholder="新增需求、临时会议、资料变化、学习卡点等"
                        />
                      </label>
                    </div>
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>

        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <MessageSquareText className="h-4 w-4 text-slate-700" />
                今日总结输入
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <label className="block text-xs font-semibold text-slate-500">
                今日总结
                <textarea
                  className={cn(textareaClassName, "mt-1")}
                  value={reviewNotes}
                  onChange={(event) => setReviewNotes(event.target.value)}
                  placeholder="今天整体推进如何？哪些完成得好，哪些消耗超预期？"
                />
              </label>
              <label className="block text-xs font-semibold text-slate-500">
                新情况 / 明日需要关注
                <textarea
                  className={cn(textareaClassName, "mt-1")}
                  value={reviewNewSituation}
                  onChange={(event) => setReviewNewSituation(event.target.value)}
                  placeholder="新增风险、临时变化、明天需要优先处理的内容"
                />
              </label>
              {error ? <div className="rounded-md bg-red-50 px-3 py-2 text-sm font-medium text-red-700">{error}</div> : null}
              <Button type="button" className="w-full" onClick={submitReview} disabled={saving || !items.length}>
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <CheckCircle2 className="h-4 w-4" />}
                完成回顾并生成总结
              </Button>
            </CardContent>
          </Card>

          {report ? <ReportCard report={report} aiMeta={aiMeta} /> : null}
        </div>
      </section>
    </div>
  );
}
