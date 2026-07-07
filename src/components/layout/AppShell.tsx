import { Sidebar } from "@/components/layout/Sidebar";
import { TopBar } from "@/components/layout/TopBar";
import { getTodayPlanSidebarStatus } from "@/lib/today-plan-status";

export async function AppShell({ children }: { children: React.ReactNode }) {
  const todayPlanStatus = await getTodayPlanSidebarStatus();

  return (
    <div className="min-h-screen bg-slate-50">
      <Sidebar todayPlanStatus={todayPlanStatus} />
      <TopBar />
      <main className="pt-28 lg:ml-64 lg:pt-[72px]">
        <div className="mx-auto max-w-[1320px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</div>
      </main>
    </div>
  );
}
