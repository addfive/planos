import { NextResponse } from "next/server";
import { getCurrentBusinessUser, forbiddenResponse, unauthorizedResponse } from "@/lib/auth-session";
import { prisma } from "@/lib/prisma";
import { writeAuditLog } from "@/lib/audit";

export const runtime = "nodejs";

export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await getCurrentBusinessUser();
  if (!user) return unauthorizedResponse();
  if (user.role !== "admin") return forbiddenResponse();

  const { id } = await context.params;
  const target = await prisma.user.findUnique({ where: { id }, select: { id: true } });
  if (!target) return NextResponse.json({ error: "用户不存在" }, { status: 404 });

  const result = await prisma.session.deleteMany({ where: { userId: id } });
  await writeAuditLog({
    actorUserId: user.id,
    targetUserId: id,
    action: "USER_SESSIONS_REVOKED",
    metadata: { count: result.count }
  });

  return NextResponse.json({ ok: true, count: result.count });
}
