import { ClipboardCheck } from "lucide-react";
import { DailyReviewBoard } from "@/components/planner/DailyReviewBoard";
import { GeneratePlanButton } from "@/components/planner/GeneratePlanButton";
import { Badge } from "@/components/ui/Badge";
import { getTodayDateString } from "@/lib/date";
import { dailyPlanStatusLabel } from "@/lib/labels";
import { getDailyReview } from "@/lib/review-service";
import { requirePageUser } from "@/lib/auth-session";

export const dynamic = "force-dynamic";

export default async function ReviewPage() {
  const user = await requirePageUser();
  const date = getTodayDateString(new Date(), user.timezone);
  const plan = await getDailyReview(user.id, date);

  return (
    <div className="space-y-6">
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-950">每日回顾</h1>
          <p className="mt-2 text-sm text-slate-500">
            核对今日待办的完成情况、记录新情况，并由 AI 生成工作事项和学习内容回顾。
          </p>
        </div>
        {plan ? (
          <Badge
            className={
              plan.status === "REVIEWED"
                ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                : "border-blue-200 bg-blue-50 text-blue-700"
            }
          >
            {date} · {dailyPlanStatusLabel[plan.status]}
          </Badge>
        ) : null}
      </section>

      {plan ? (
        <DailyReviewBoard plan={plan} date={date} />
      ) : (
        <section className="rounded-md border border-dashed border-slate-300 bg-white p-8 text-center shadow-soft">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-md bg-slate-100 text-slate-600">
            <ClipboardCheck className="h-5 w-5" />
          </div>
          <h2 className="mt-4 text-base font-semibold text-slate-950">今天还没有可回顾的计划</h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">
            先生成今日待办，执行后这里会按任务逐条核对，并形成 AI 总结报告。
          </p>
          <div className="mt-5">
            <GeneratePlanButton />
          </div>
        </section>
      )}
    </div>
  );
}
