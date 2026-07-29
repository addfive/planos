import { NextResponse } from "next/server";
import { hashInvitationToken } from "@/lib/invitations";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function GET(_request: Request, context: { params: Promise<{ token: string }> }) {
  const { token } = await context.params;
  const invitation = await prisma.invitation.findUnique({
    where: { tokenHash: hashInvitationToken(token) },
    select: {
      email: true,
      expiresAt: true,
      usedAt: true
    }
  });

  if (!invitation || invitation.usedAt || invitation.expiresAt <= new Date()) {
    return NextResponse.json({ error: "邀请链接无效、已使用或已过期" }, { status: 404 });
  }

  return NextResponse.json({
    email: invitation.email,
    expiresAt: invitation.expiresAt.toISOString()
  });
}
