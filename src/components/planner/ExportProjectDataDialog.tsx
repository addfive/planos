"use client";

import { useMemo, useState } from "react";
import { CalendarDays, Download, X } from "lucide-react";
import { Button } from "@/components/ui/Button";

type RangeMode = "current" | "previous" | "custom";

function getMonthRange(anchor: string, offset: number) {
  const [year, month] = anchor.split("-").map(Number);
  const first = new Date(Date.UTC(year, month - 1 + offset, 1));
  const last = new Date(Date.UTC(year, month + offset, 0));
  return {
    start: first.toISOString().slice(0, 10),
    end: last.toISOString().slice(0, 10)
  };
}

export function ExportProjectDataDialog({ today }: { today: string }) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<RangeMode>("current");
  const currentMonth = useMemo(() => getMonthRange(today, 0), [today]);
  const previousMonth = useMemo(() => getMonthRange(today, -1), [today]);
  const [customStart, setCustomStart] = useState(currentMonth.start);
  const [customEnd, setCustomEnd] = useState(today);

  const selectedRange = mode === "current" ? currentMonth : mode === "previous" ? previousMonth : {
    start: customStart,
    end: customEnd
  };

  const startDate = new Date(`${selectedRange.start}T00:00:00Z`);
  const endDate = new Date(`${selectedRange.end}T00:00:00Z`);
  const days = Math.floor((endDate.getTime() - startDate.getTime()) / 86_400_000) + 1;
  const rangeValid = Boolean(selectedRange.start && selectedRange.end && days >= 1 && days <= 366);

  function download() {
    if (!rangeValid) {
      return;
    }
    const params = new URLSearchParams(selectedRange);
    window.location.assign(`/api/exports/project-data?${params.toString()}`);
    setOpen(false);
  }

  return (
    <>
      <Button type="button" variant="secondary" onClick={() => setOpen(true)}>
        <Download className="h-4 w-4" />
        导出数据
      </Button>

      {open ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/30 px-4 py-8 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-md border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <div>
                <h2 className="text-base font-semibold text-slate-950">导出项目数据</h2>
                <p className="mt-1 text-xs text-slate-500">生成包含项目、任务、每日执行和回顾的 Excel 文件。</p>
              </div>
              <button
                type="button"
                aria-label="关闭导出窗口"
                className="flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 text-slate-500 hover:bg-slate-50 hover:text-slate-950"
                onClick={() => setOpen(false)}
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-5 p-5">
              <div className="grid grid-cols-3 gap-2 rounded-md bg-slate-100 p-1">
                {([
                  ["current", "本月"],
                  ["previous", "上月"],
                  ["custom", "自定义"]
                ] as const).map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    className={`h-9 rounded-md text-sm font-medium transition ${
                      mode === value ? "bg-white text-slate-950 shadow-sm" : "text-slate-600 hover:text-slate-950"
                    }`}
                    onClick={() => setMode(value)}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {mode === "custom" ? (
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="space-y-2 text-sm font-medium text-slate-700">
                    <span>开始日期</span>
                    <input
                      type="date"
                      value={customStart}
                      onChange={(event) => setCustomStart(event.target.value)}
                      className="h-10 w-full rounded-md border border-slate-200 px-3 text-slate-950 outline-none focus:border-blue-500"
                    />
                  </label>
                  <label className="space-y-2 text-sm font-medium text-slate-700">
                    <span>结束日期</span>
                    <input
                      type="date"
                      value={customEnd}
                      onChange={(event) => setCustomEnd(event.target.value)}
                      className="h-10 w-full rounded-md border border-slate-200 px-3 text-slate-950 outline-none focus:border-blue-500"
                    />
                  </label>
                </div>
              ) : null}

              <div className="flex items-start gap-3 rounded-md border border-slate-200 bg-slate-50 px-4 py-3">
                <CalendarDays className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-900">
                    {selectedRange.start} 至 {selectedRange.end}
                  </p>
                  <p className={`mt-1 text-xs ${rangeValid ? "text-slate-500" : "text-red-600"}`}>
                    {rangeValid ? `共 ${days} 天，最大支持 366 天。` : "请选择有效范围，且不能超过 366 天。"}
                  </p>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t border-slate-100 px-5 py-4">
              <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
                取消
              </Button>
              <Button type="button" disabled={!rangeValid} onClick={download}>
                <Download className="h-4 w-4" />
                下载 Excel
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
