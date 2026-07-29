import type { DailyPlanStatus, TaskStatus } from "@prisma/client";
import { getAutomationSetting } from "@/lib/automation-settings-service";
import { getTodayDateString } from "@/lib/date";
import { getDailyPlan } from "@/lib/planner-service";

export type TodayPlanSidebarStatus = {
  date: string;
  href: string;
  itemCount: number;
  completedCount: number;
  totalMinutes: number;
  durationLabel: string;
  progressPercent: number;
  generatedTime: string;
  status: DailyPlanStatus | "NONE";
  statusLabel: string;
  actionLabel: string;
  detailLabel: string;
};

function timeToMinutes(value: string) {
  const [hour, minute] = value.split(":").map(Number);
  if (!Number.isFinite(hour) || !Number.isFinite(minute)) return 0;
  return hour * 60 + minute;
}

function itemMinutes(startTime: string, endTime: string, fallbackMinutes: number) {
  const start = timeToMinutes(startTime);
  const end = timeToMinutes(endTime);
  const diff = end >= start ? end - start : end + 24 * 60 - start;
  return diff > 0 ? diff : fallbackMinutes;
}

function formatDuration(minutes: number) {
  if (minutes <= 0) return "0m";
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (!hours) return `${rest}m`;
  return rest ? `${hours}h${rest}m` : `${hours}h`;
}

function statusText(status: DailyPlanStatus | "NONE") {
  const labels: Record<TodayPlanSidebarStatus["status"], string> = {
    NONE: "未生成",
    DRAFT: "草稿待确认",
    PUBLISHED: "待回顾",
    REVIEWED: "已回顾"
  };
  return labels[status];
}

function actionText(status: DailyPlanStatus | "NONE") {
  const labels: Record<TodayPlanSidebarStatus["status"], string> = {
    NONE: "点击生成",
    DRAFT: "点击确认发布",
    PUBLISHED: "点击进入回顾",
    REVIEWED: "查看总结"
  };
  return labels[status];
}

function statusHref(status: DailyPlanStatus | "NONE") {
  if (status === "PUBLISHED" || status === "REVIEWED") return "/review";
  return "/today";
}

function isDone(status?: TaskStatus | null) {
  return status === "DONE";
}

export async function getTodayPlanSidebarStatus(userId: string, timeZone: string): Promise<TodayPlanSidebarStatus> {
  const date = getTodayDateString(new Date(), timeZone);
  const [plan, setting] = await Promise.all([getDailyPlan(userId, date), getAutomationSetting(userId)]);
  const status = plan?.status ?? "NONE";
  const itemCount = plan?.items.length ?? 0;
  const completedCount = plan?.items.filter((item) => isDone(item.reviewStatus ?? item.task.status)).length ?? 0;
  const totalMinutes =
    plan?.items.reduce(
      (sum, item) => sum + itemMinutes(item.startTime, item.endTime, item.task.estimatedMinutes),
      0
    ) ?? 0;
  const progressPercent = itemCount ? Math.round((completedCount / itemCount) * 100) : 0;

  return {
    date,
    href: statusHref(status),
    itemCount,
    completedCount,
    totalMinutes,
    durationLabel: formatDuration(totalMinutes),
    progressPercent,
    generatedTime: setting.morningGenerateTime,
    status,
    statusLabel: statusText(status),
    actionLabel: actionText(status),
    detailLabel: `${setting.aiAutoGenerate ? "自动生成" : "手动生成"} ${setting.morningGenerateTime} · ${statusText(status)}`
  };
}
