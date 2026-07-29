import { Clock3, Mail, UserRound } from "lucide-react";
import { AccountSettingsForm } from "@/components/account/AccountSettingsForm";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { requirePageUser } from "@/lib/auth-session";

export const dynamic = "force-dynamic";

export default async function AccountPage() {
  const user = await requirePageUser();

  return (
    <div className="space-y-6">
      <section>
        <h1 className="text-2xl font-bold text-slate-950">账号设置</h1>
        <p className="mt-2 text-sm text-slate-500">管理账号信息和影响每日计划的个人时区。</p>
      </section>
      <section className="grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>账号信息</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4 text-sm">
            <div className="flex items-center gap-3">
              <UserRound className="h-4 w-4 text-slate-400" />
              <span className="font-medium text-slate-950">{user.name}</span>
            </div>
            <div className="flex items-center gap-3">
              <Mail className="h-4 w-4 text-slate-400" />
              <span className="text-slate-600">{user.email}</span>
            </div>
            <div className="flex items-center gap-3">
              <Clock3 className="h-4 w-4 text-slate-400" />
              <span className="text-slate-600">{user.timezone}</span>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>日期与自动化时区</CardTitle>
          </CardHeader>
          <CardContent>
            <AccountSettingsForm initialTimezone={user.timezone} />
          </CardContent>
        </Card>
      </section>
    </div>
  );
}
