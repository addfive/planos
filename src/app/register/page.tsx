import { AuthFrame } from "@/components/auth/AuthFrame";
import { RegisterForm } from "@/components/auth/RegisterForm";
import { hashInvitationToken } from "@/lib/invitations";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function RegisterPage({
  searchParams
}: {
  searchParams: Promise<{ invite?: string }>;
}) {
  const { invite = "" } = await searchParams;
  const invitation = invite
    ? await prisma.invitation.findUnique({
        where: { tokenHash: hashInvitationToken(invite) },
        select: { email: true, usedAt: true, expiresAt: true }
      })
    : null;
  const valid = invitation && !invitation.usedAt && invitation.expiresAt > new Date();

  return (
    <AuthFrame
      title={valid ? "接受邀请" : "邀请链接不可用"}
      description={valid ? "设置姓名与密码后即可进入你的独立工作区。" : "该邀请可能已使用、已过期或地址不完整。"}
    >
      {valid ? (
        <RegisterForm inviteToken={invite} email={invitation.email} />
      ) : (
        <div className="rounded-md border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          请联系管理员重新生成邀请链接。
        </div>
      )}
    </AuthFrame>
  );
}
