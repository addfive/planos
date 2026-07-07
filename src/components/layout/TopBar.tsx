"use client";

import { useEffect, useState } from "react";
import { Sparkles } from "lucide-react";

export function TopBar() {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 30000);
    return () => window.clearInterval(id);
  }, []);

  const dateLabel = new Intl.DateTimeFormat("zh-CN", {
    timeZone: "Asia/Shanghai",
    dateStyle: "full"
  }).format(now);

  const timeLabel = new Intl.DateTimeFormat("zh-CN", {
    timeZone: "Asia/Shanghai",
    hour: "2-digit",
    minute: "2-digit"
  }).format(now);

  return (
    <header className="fixed left-0 right-0 top-0 z-10 flex min-h-[72px] flex-col gap-3 border-b border-slate-200 bg-white px-4 py-3 sm:flex-row sm:items-center sm:justify-between lg:left-64 lg:px-8 lg:py-4">
      <div>
        <div className="text-sm font-semibold text-slate-950">{dateLabel}</div>
        <div className="mt-1 text-xs text-slate-500">当前时间 {timeLabel} · 今日计划状态会随发布更新</div>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <div className="inline-flex h-8 items-center gap-2 rounded-md border border-emerald-200 bg-emerald-50 px-3 text-xs font-semibold text-emerald-700">
          <Sparkles className="h-3.5 w-3.5" />
          项目驱动生成
        </div>
      </div>
    </header>
  );
}
