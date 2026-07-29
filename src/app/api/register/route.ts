import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { writeAuditLog } from "@/lib/audit";
import { hashInvitationToken, normalizeEmail } from "@/lib/invitations";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

type RegisterInput = {
  inviteToken?: string;
  name?: string;
  email?: string;
  password?: string;
};

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as RegisterInput;
  const inviteToken = body.inviteToken?.trim();
  const name = body.name?.trim();
  const email = normalizeEmail(body.email || "");
  const password = body.password || "";

  if (!inviteToken || !name || !email || password.length < 10) {
    return NextResponse.json({ error: "请填写有效的邀请码、姓名、邮箱和至少 10 位密码" }, { status: 400 });
  }

  const invitation = await prisma.invitation.findUnique({
    where: { tokenHash: hashInvitationToken(inviteToken) }
  });

  if (
    !invitation ||
    invitation.usedAt ||
    invitation.expiresAt <= new Date() ||
    normalizeEmail(invitation.email) !== email
  ) {
    return NextResponse.json({ error: "邀请链接无效、已使用或已过期" }, { status: 400 });
  }

  const existingUser = await prisma.user.findUnique({ where: { email }, select: { id: true } });
  if (existingUser) {
    return NextResponse.json({ error: "该邮箱已经注册" }, { status: 409 });
  }

  try {
    const result = await auth.api.createUser({
      body: {
        email,
        password,
        name,
        role: "user",
        data: {
          timezone: "Asia/Shanghai",
          mustChangePassword: false
        }
      }
    });

    await prisma.invitation.update({
      where: { id: invitation.id },
      data: {
        usedAt: new Date(),
        usedById: result.user.id
      }
    });
    await writeAuditLog({
      actorUserId: result.user.id,
      targetUserId: result.user.id,
      action: "INVITATION_USED",
      metadata: { invitationId: invitation.id }
    });

    return NextResponse.json({ ok: true }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "注册失败" },
      { status: 400 }
    );
  }
}
