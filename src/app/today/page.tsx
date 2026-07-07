import { CalendarClock } from "lucide-react";
import { AiPlanPanel } from "@/components/planner/AiPlanPanel";
import { GeneratePlanButton } from "@/components/planner/GeneratePlanButton";
import { PublishPlanButton } from "@/components/planner/PublishPlanButton";
import { PlanItemWithTask, TaskCard } from "@/components/planner/TaskCard";
import { Badge } from "@/components/ui/Badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { getDayPeriod, getTodayDateString } from "@/lib/date";
import { dailyPlanStatusLabel } from "@/lib/labels";
import { getDailyPlan } from "@/lib/planner-service";

export const dynamic = "force-dynamic";

const periods = ["上午", "下午", "晚上"] as const;

export default async function TodayPage() {
  const date = getTodayDateString();
  const plan = await getDailyPlan(date);
  const grouped = new Map<(typeof periods)[number], PlanItemWithTask[]>(
    periods.map((period) => [period, []])
  );

  for (const item of plan?.items ?? []) {
    const period = getDayPeriod(item.startTime) as (typeof periods)[number];
    grouped.get(period)?.push(item);
  }

  return (
    <div className="space-y-6">
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-950">今日待办时间轴</h1>
          <p className="mt-2 text-sm text-slate-500">
            今日任务来自项目看板，保留时间段、所属项目、优先级和 AI 推荐理由。
          </p>
        </div>
        <div className="flex gap-3">
          <GeneratePlanButton />
          {plan?.status === "DRAFT" ? <PublishPlanButton date={date} /> : null}
        </div>
      </section>

      {plan ? (
        <section className="rounded-md border border-slate-200 bg-white px-4 py-3 shadow-soft">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-md bg-blue-50 text-blue-700">
                <CalendarClock className="h-4 w-4" />
              </div>
              <div>
                <div className="text-sm font-semibold text-slate-950">
                  {date} · {dailyPlanStatusLabel[plan.status]}
                </div>
                <div className="text-xs text-slate-500">{plan.summary}</div>
              </div>
            </div>
            <Badge
              className={
                plan.status === "DRAFT"
                  ? "border-amber-200 bg-amber-50 text-amber-700"
                  : "border-emerald-200 bg-emerald-50 text-emerald-700"
              }
            >
              {plan.status === "DRAFT" ? "等待确认发布" : "今日看板已发布"}
            </Badge>
          </div>
        </section>
      ) : (
        <section className="rounded-md border border-dashed border-slate-300 bg-white p-8 text-center">
          <h2 className="text-base font-semibold text-slate-950">今天还没有计划</h2>
          <p className="mt-2 text-sm text-slate-500">
            点击“生成今日待办”，Mock AI 会从项目任务池中选择高价值任务并安排时间块。
          </p>
          <div className="mt-5">
            <GeneratePlanButton />
          </div>
        </section>
      )}

      <section className="grid gap-6 xl:grid-cols-[1fr_360px]">
        <Card>
          <CardHeader>
            <CardTitle>执行时间轴</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            {periods.map((period) => {
              const items = grouped.get(period) ?? [];
              return (
                <div key={period} className="grid gap-4 lg:grid-cols-[96px_1fr]">
                  <div>
                    <div className="sticky top-24 text-sm font-semibold text-slate-950">{period}</div>
                  </div>
                  <div className="space-y-3 border-l border-slate-200 pl-5">
                    {items.length ? (
                      items.map((item) => (
                        <div key={item.id} className="relative">
                          <div
                            className="absolute -left-[27px] top-5 h-3 w-3 rounded-full border-2 border-white"
                            style={{ backgroundColor: item.task.project.color }}
                          />
                          <TaskCard item={item} />
                        </div>
                      ))
                    ) : (
                      <div className="rounded-md border border-dashed border-slate-200 bg-slate-50 p-4 text-sm text-slate-400">
                        该时段暂无任务
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </CardContent>
        </Card>

        <div className="space-y-4">
          <AiPlanPanel summary={plan?.summary} rationale={plan?.aiRationale} />
          <Card>
            <CardHeader>
              <CardTitle>自动化设置预览</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm text-slate-600">
              <div className="flex items-center justify-between rounded-md bg-slate-50 px-3 py-2">
                <span>每日计划生成</span>
                <span className="font-mono font-semibold text-slate-950">09:00</span>
              </div>
              <div className="flex items-center justify-between rounded-md bg-slate-50 px-3 py-2">
                <span>发布策略</span>
                <span className="font-semibold text-slate-950">用户确认</span>
              </div>
              <div className="rounded-md border border-blue-100 bg-blue-50 px-3 py-2 text-xs text-blue-800">
                MVP 暂不启动真实 cron；后续可将此设置接入 BullMQ 或系统定时任务。
              </div>
            </CardContent>
          </Card>
        </div>
      </section>
    </div>
  );
}
