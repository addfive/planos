import { NextResponse } from "next/server";
import { getCurrentBusinessUser, forbiddenResponse, unauthorizedResponse } from "@/lib/auth-session";
import { prisma } from "@/lib/prisma";
import { writeAuditLog } from "@/lib/audit";

export const runtime = "nodejs";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await getCurrentBusinessUser();
  if (!user) return unauthorizedResponse();
  if (user.role !== "admin") return forbiddenResponse();

  const { id } = await context.params;
  if (id === user.id) {
    return NextResponse.json({ error: "不能禁用当前管理员账号" }, { status: 400 });
  }

  const body = await request.json().catch(() => ({}));
  const disabled = Boolean(body.disabled);
  const target = await prisma.user.findUnique({ where: { id }, select: { id: true } });
  if (!target) return NextResponse.json({ error: "用户不存在" }, { status: 404 });

  await prisma.$transaction([
    prisma.user.update({
      where: { id },
      data: {
        banned: disabled,
        banReason: disabled ? "管理员禁用" : null,
        banExpires: null
      }
    }),
    ...(disabled ? [prisma.session.deleteMany({ where: { userId: id } })] : [])
  ]);

  await writeAuditLog({
    actorUserId: user.id,
    targetUserId: id,
    action: disabled ? "USER_DISABLED" : "USER_ENABLED"
  });

  return NextResponse.json({ ok: true });
}
