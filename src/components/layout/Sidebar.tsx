"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { LucideIcon } from "lucide-react";
import { ArrowRight, Bot, CalendarClock, CheckSquare, LayoutDashboard, Settings, ShieldCheck, Workflow } from "lucide-react";
import type { TodayPlanSidebarStatus } from "@/lib/today-plan-status";
import { cn } from "@/lib/utils";

type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  disabled?: boolean;
};

const navItems: NavItem[] = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/projects", label: "项目看板", icon: Workflow },
  { href: "/today", label: "今日待办", icon: CalendarClock },
  { href: "/review", label: "每日回顾", icon: CheckSquare },
  { href: "/automation", label: "自动化设置", icon: Settings },
  { href: "/assistant", label: "AI 助手", icon: Bot }
];

function statusTone(status: TodayPlanSidebarStatus["status"]) {
  if (status === "DRAFT") return "border-amber-200 bg-amber-50 text-amber-700";
  if (status === "PUBLISHED") return "border-blue-200 bg-blue-50 text-blue-700";
  if (status === "REVIEWED") return "border-emerald-200 bg-emerald-50 text-emerald-700";
  return "border-slate-200 bg-slate-50 text-slate-600";
}

export function Sidebar({
  todayPlanStatus,
  isAdmin
}: {
  todayPlanStatus: TodayPlanSidebarStatus;
  isAdmin: boolean;
}) {
  const pathname = usePathname();
  const statusActive = pathname === todayPlanStatus.href;
  const visibleNavItems = isAdmin
    ? [...navItems, { href: "/admin/users", label: "账号管理", icon: ShieldCheck }]
    : navItems;

  return (
    <aside className="fixed inset-y-0 left-0 z-20 hidden w-64 flex-col border-r border-slate-200 bg-white lg:flex">
      <div className="flex h-[72px] items-center gap-3 border-b border-slate-100 px-5 py-5">
        <div className="flex h-9 w-9 items-center justify-center rounded-md bg-slate-950 text-sm font-bold text-white">
          P
        </div>
        <div>
          <div className="text-sm font-bold text-slate-950">PlanOS</div>
          <div className="text-xs text-slate-500">Project driven day</div>
        </div>
      </div>
      <nav className="flex-1 space-y-1 px-3 py-4">
        {visibleNavItems.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href;
          const content = (
            <span
              className={cn(
                "flex h-9 items-center gap-3 rounded-md px-3 text-sm font-medium",
                active && "border border-blue-100 bg-blue-50 text-blue-900",
                !active && !item.disabled && "text-slate-600 hover:bg-slate-50 hover:text-slate-950",
                item.disabled && "cursor-not-allowed text-slate-400"
              )}
            >
              <Icon className="h-4 w-4" />
              {item.label}
            </span>
          );

          return item.disabled ? (
            <div key={item.href}>{content}</div>
          ) : (
            <Link key={item.href} href={item.href}>
              {content}
            </Link>
          );
        })}
      </nav>
      <Link
        href={todayPlanStatus.href}
        className={cn(
          "m-4 rounded-md border bg-slate-50 p-4 transition hover:border-blue-200 hover:bg-blue-50/60",
          statusActive ? "border-blue-200 bg-blue-50" : "border-slate-200"
        )}
        aria-label={`今日计划状态：${todayPlanStatus.statusLabel}`}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="text-xs font-semibold text-slate-500">今日计划状态</div>
          <span className={cn("rounded border px-1.5 py-0.5 text-[11px] font-semibold", statusTone(todayPlanStatus.status))}>
            {todayPlanStatus.statusLabel}
          </span>
        </div>
        <div className="mt-2 text-sm font-semibold text-slate-950">
          {todayPlanStatus.itemCount ? `${todayPlanStatus.itemCount} 个任务 · ${todayPlanStatus.durationLabel}` : "今天还没有计划"}
        </div>
        <div className="mt-1 text-xs text-slate-500">
          完成 {todayPlanStatus.completedCount}/{todayPlanStatus.itemCount} · {todayPlanStatus.progressPercent}%
        </div>
        <div className="mt-3 h-2 rounded-full bg-slate-200">
          <div
            className="h-2 rounded-full bg-blue-600 transition-all"
            style={{ width: `${todayPlanStatus.progressPercent}%` }}
          />
        </div>
        <div className="mt-3 flex items-center justify-between gap-2 text-xs text-slate-500">
          <span>{todayPlanStatus.detailLabel}</span>
          <span className="flex shrink-0 items-center gap-1 font-semibold text-blue-700">
            {todayPlanStatus.actionLabel}
            <ArrowRight className="h-3 w-3" />
          </span>
        </div>
      </Link>
    </aside>
  );
}
