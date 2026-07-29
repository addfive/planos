import { NextResponse } from "next/server";
import { getCurrentBusinessUser, forbiddenResponse, unauthorizedResponse } from "@/lib/auth-session";
import { createInvitationToken, hashInvitationToken, normalizeEmail } from "@/lib/invitations";
import { prisma } from "@/lib/prisma";
import { writeAuditLog } from "@/lib/audit";

export const runtime = "nodejs";

export async function GET() {
  const user = await getCurrentBusinessUser();
  if (!user) return unauthorizedResponse();
  if (user.role !== "admin") return forbiddenResponse();

  const invitations = await prisma.invitation.findMany({
    orderBy: { createdAt: "desc" },
    take: 100,
    select: {
      id: true,
      email: true,
      expiresAt: true,
      usedAt: true,
      createdAt: true
    }
  });
  return NextResponse.json(invitations);
}

export async function POST(request: Request) {
  const user = await getCurrentBusinessUser();
  if (!user) return unauthorizedResponse();
  if (user.role !== "admin") return forbiddenResponse();

  const body = await request.json().catch(() => ({}));
  const email = normalizeEmail(body.email || "");
  if (!email || !email.includes("@")) {
    return NextResponse.json({ error: "请输入有效邮箱" }, { status: 400 });
  }

  const existingUser = await prisma.user.findUnique({ where: { email }, select: { id: true } });
  if (existingUser) {
    return NextResponse.json({ error: "该邮箱已经注册" }, { status: 409 });
  }

  const token = createInvitationToken();
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  const invitation = await prisma.invitation.create({
    data: {
      email,
      tokenHash: hashInvitationToken(token),
      expiresAt,
      createdById: user.id
    }
  });

  await writeAuditLog({
    actorUserId: user.id,
    action: "INVITATION_CREATED",
    metadata: { invitationId: invitation.id, expiresAt: expiresAt.toISOString() }
  });

  const baseUrl = (process.env.BETTER_AUTH_URL || new URL(request.url).origin).replace(/\/$/, "");
  return NextResponse.json(
    {
      id: invitation.id,
      email,
      expiresAt: expiresAt.toISOString(),
      inviteUrl: `${baseUrl}/register?invite=${encodeURIComponent(token)}`
    },
    { status: 201 }
  );
}
