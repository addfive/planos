import { Activity, CalendarClock, FolderKanban, Sparkles } from "lucide-react";
import { AiPlanPanel } from "@/components/planner/AiPlanPanel";
import { GeneratePlanButton } from "@/components/planner/GeneratePlanButton";
import { ProjectCard } from "@/components/planner/ProjectCard";
import { StatsCard } from "@/components/planner/StatsCard";
import { TaskCard } from "@/components/planner/TaskCard";
import { Badge } from "@/components/ui/Badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { getTodayDateString } from "@/lib/date";
import { dailyPlanStatusLabel } from "@/lib/labels";
import { getDailyPlan, getProjectBoardData } from "@/lib/planner-service";
import { prisma } from "@/lib/prisma";
import { requirePageUser } from "@/lib/auth-session";
import { getAutomationSetting } from "@/lib/automation-settings-service";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const user = await requirePageUser();
  const date = getTodayDateString(new Date(), user.timezone);
  const [projects, plan, taskCount, settings] = await Promise.all([
    getProjectBoardData(user.id),
    getDailyPlan(user.id, date),
    prisma.task.count({ where: { userId: user.id, status: { in: ["TODO", "DOING", "DEFERRED"] } } }),
    getAutomationSetting(user.id)
  ]);

  const activeProjects = projects.filter((project) => project.status === "ACTIVE");
  const riskyProjects = activeProjects.filter((project) => project.risk);
  const totalMinutes =
    plan?.items.reduce((sum, item) => sum + item.task.estimatedMinutes, 0) ??
    activeProjects.reduce(
      (sum, project) => sum + project.tasks.slice(0, 1).reduce((taskSum, task) => taskSum + task.estimatedMinutes, 0),
      0
    );

  return (
    <div className="space-y-6">
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-950">Dashboard 总览</h1>
          <p className="mt-2 text-sm text-slate-500">
            项目看板负责长期目标，今日看板负责执行，AI 把项目进度拆成今天可完成的时间块。
          </p>
        </div>
        <GeneratePlanButton />
      </section>

      <section className="grid gap-4 lg:grid-cols-4">
        <StatsCard icon={FolderKanban} label="活跃项目" value={`${activeProjects.length}`} detail="工作和学习项目" />
        <StatsCard icon={CalendarClock} label="今日计划" value={plan ? dailyPlanStatusLabel[plan.status] : "未生成"} detail={plan ? `${plan.items.length} 个任务` : "等待生成草稿"} />
        <StatsCard icon={Activity} label="待处理任务" value={`${taskCount}`} detail={`${riskyProjects.length} 个项目有风险`} />
        <StatsCard icon={Sparkles} label="预计专注" value={`${Math.round(totalMinutes / 60)}h`} detail={`自动化 ${settings?.morningGenerateTime ?? "09:00"}`} />
      </section>

      <section className="grid gap-6 xl:grid-cols-[1.25fr_0.85fr]">
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-950">项目看板</h2>
            <Badge className="border-slate-200 bg-white text-slate-600">长期目标</Badge>
          </div>
          <div className="grid gap-4 lg:grid-cols-2">
            {activeProjects.slice(0, 4).map((project) => (
              <ProjectCard key={project.id} project={project} compact />
            ))}
          </div>
        </div>

        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-950">今日待办</h2>
            <Badge className="border-slate-200 bg-white text-slate-600">
              {plan ? `${plan.items.length} 项` : "未生成"}
            </Badge>
          </div>
          <Card>
            <CardHeader>
              <CardTitle>{date}</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {plan?.items.length ? (
                plan.items.slice(0, 4).map((item) => <TaskCard key={item.id} item={item} />)
              ) : (
                <div className="rounded-md border border-dashed border-slate-200 bg-slate-50 p-6 text-sm text-slate-500">
                  今天还没有计划。点击“生成今日待办”，系统会读取活跃项目和任务池生成草稿。
                </div>
              )}
            </CardContent>
          </Card>
          <AiPlanPanel summary={plan?.summary} rationale={plan?.aiRationale} />
        </div>
      </section>
    </div>
  );
}
