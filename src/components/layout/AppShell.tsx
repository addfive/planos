import { Sidebar } from "@/components/layout/Sidebar";
import { TopBar } from "@/components/layout/TopBar";
import { getTodayPlanSidebarStatus } from "@/lib/today-plan-status";
import type { CurrentUser } from "@/lib/auth-session";

export async function AppShell({ children, user }: { children: React.ReactNode; user: CurrentUser }) {
  const todayPlanStatus = await getTodayPlanSidebarStatus(user.id, user.timezone);

  return (
    <div className="min-h-screen bg-slate-50">
      <Sidebar todayPlanStatus={todayPlanStatus} isAdmin={user.role === "admin"} />
      <TopBar user={user} />
      <main className="pt-28 lg:ml-64 lg:pt-[72px]">
        <div className="mx-auto max-w-[1320px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</div>
      </main>
    </div>
  );
}
