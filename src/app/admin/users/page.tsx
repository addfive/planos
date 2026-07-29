import { AdminUsersPanel } from "@/components/admin/AdminUsersPanel";
import { requireAdminUser } from "@/lib/auth-session";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function AdminUsersPage() {
  const currentUser = await requireAdminUser();
  const [users, invitations] = await Promise.all([
    prisma.user.findMany({
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        banned: true,
        mustChangePassword: true,
        timezone: true,
        createdAt: true,
        _count: { select: { sessions: true } }
      }
    }),
    prisma.invitation.findMany({
      orderBy: { createdAt: "desc" },
      take: 100,
      select: {
        id: true,
        email: true,
        expiresAt: true,
        usedAt: true,
        createdAt: true
      }
    })
  ]);

  return (
    <div className="space-y-6">
      <section>
        <h1 className="text-2xl font-bold text-slate-950">账号管理</h1>
        <p className="mt-2 text-sm text-slate-500">管理邀请、账号状态、临时密码和登录会话。管理员无法查看其他用户的业务数据。</p>
      </section>
      <AdminUsersPanel
        currentUserId={currentUser.id}
        initialUsers={users.map((user) => ({ ...user, createdAt: user.createdAt.toISOString() }))}
        initialInvitations={invitations.map((invitation) => ({
          ...invitation,
          createdAt: invitation.createdAt.toISOString(),
          expiresAt: invitation.expiresAt.toISOString(),
          usedAt: invitation.usedAt?.toISOString() ?? null
        }))}
      />
    </div>
  );
}
