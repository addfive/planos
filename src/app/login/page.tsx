import { redirect } from "next/navigation";
import { AuthFrame } from "@/components/auth/AuthFrame";
import { LoginForm } from "@/components/auth/LoginForm";
import { getCurrentUser } from "@/lib/auth-session";

export const dynamic = "force-dynamic";

export default async function LoginPage({
  searchParams
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const user = await getCurrentUser();
  if (user) redirect(user.mustChangePassword ? "/account/change-password" : "/");
  const params = await searchParams;

  return (
    <AuthFrame title="登录 PlanOS" description="使用管理员邀请创建的邮箱账号继续。">
      <LoginForm nextPath={params.next || "/"} />
    </AuthFrame>
  );
}
