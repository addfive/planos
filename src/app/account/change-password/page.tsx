import { ChangePasswordForm } from "@/components/account/ChangePasswordForm";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { requirePageUser } from "@/lib/auth-session";

export const dynamic = "force-dynamic";

export default async function ChangePasswordPage() {
  const user = await requirePageUser({ allowPasswordChange: true });

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <section>
        <h1 className="text-2xl font-bold text-slate-950">修改密码</h1>
        <p className="mt-2 text-sm text-slate-500">新密码至少 10 位，修改后其他设备上的会话将失效。</p>
      </section>
      <Card>
        <CardHeader>
          <CardTitle>密码安全</CardTitle>
        </CardHeader>
        <CardContent>
          <ChangePasswordForm required={user.mustChangePassword} />
        </CardContent>
      </Card>
    </div>
  );
}
