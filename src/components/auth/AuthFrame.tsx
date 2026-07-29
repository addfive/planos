import { CalendarClock, CheckSquare, Workflow } from "lucide-react";

export function AuthFrame({
  title,
  description,
  children
}: {
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <main className="grid min-h-screen bg-slate-50 lg:grid-cols-[1fr_520px]">
      <section className="hidden border-r border-slate-200 bg-slate-950 px-12 py-14 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-md bg-white text-base font-bold text-slate-950">
            P
          </div>
          <div>
            <div className="font-semibold">PlanOS</div>
            <div className="text-xs text-slate-400">Project driven day</div>
          </div>
        </div>
        <div className="max-w-xl">
          <h1 className="text-4xl font-bold leading-tight">把长期项目，变成今天能完成的时间块。</h1>
          <div className="mt-10 grid gap-5 text-sm text-slate-300">
            <div className="flex items-center gap-3">
              <Workflow className="h-5 w-5 text-blue-400" />
              工作与学习项目统一管理
            </div>
            <div className="flex items-center gap-3">
              <CalendarClock className="h-5 w-5 text-emerald-400" />
              每日计划按个人时区自动生成
            </div>
            <div className="flex items-center gap-3">
              <CheckSquare className="h-5 w-5 text-amber-400" />
              执行记录和回顾数据随时导出
            </div>
          </div>
        </div>
        <div className="text-xs text-slate-500">你的项目数据只属于当前账号。</div>
      </section>

      <section className="flex items-center justify-center px-5 py-10 sm:px-10">
        <div className="w-full max-w-sm">
          <div className="mb-7 lg:hidden">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-md bg-slate-950 text-sm font-bold text-white">
                P
              </div>
              <div className="font-semibold text-slate-950">PlanOS</div>
            </div>
          </div>
          <h2 className="text-2xl font-bold text-slate-950">{title}</h2>
          <p className="mt-2 text-sm leading-6 text-slate-500">{description}</p>
          <div className="mt-7">{children}</div>
        </div>
      </section>
    </main>
  );
}
