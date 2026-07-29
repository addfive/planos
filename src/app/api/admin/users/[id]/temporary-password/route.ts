import { randomBytes } from "node:crypto";
import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getCurrentBusinessUser, forbiddenResponse, unauthorizedResponse } from "@/lib/auth-session";
import { prisma } from "@/lib/prisma";
import { writeAuditLog } from "@/lib/audit";

export const runtime = "nodejs";

function generateTemporaryPassword() {
  return `P!${randomBytes(12).toString("base64url")}9a`;
}

export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await getCurrentBusinessUser();
  if (!user) return unauthorizedResponse();
  if (user.role !== "admin") return forbiddenResponse();

  const { id } = await context.params;
  const target = await prisma.user.findUnique({ where: { id }, select: { id: true } });
  if (!target) return NextResponse.json({ error: "用户不存在" }, { status: 404 });

  const temporaryPassword = generateTemporaryPassword();
  await auth.api.setUserPassword({
    body: {
      userId: id,
      newPassword: temporaryPassword
    },
    headers: await headers()
  });

  await prisma.$transaction([
    prisma.user.update({
      where: { id },
      data: { mustChangePassword: true }
    }),
    prisma.session.deleteMany({ where: { userId: id } })
  ]);

  await writeAuditLog({
    actorUserId: user.id,
    targetUserId: id,
    action: "USER_TEMPORARY_PASSWORD_CREATED"
  });

  return NextResponse.json({ ok: true, temporaryPassword });
}
