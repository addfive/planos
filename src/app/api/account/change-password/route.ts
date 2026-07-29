import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getCurrentUser, unauthorizedResponse } from "@/lib/auth-session";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return unauthorizedResponse();
  const body = await request.json().catch(() => ({}));
  if (typeof body.currentPassword !== "string" || typeof body.newPassword !== "string" || body.newPassword.length < 10) {
    return NextResponse.json({ error: "请输入当前密码和至少 10 位的新密码" }, { status: 400 });
  }

  try {
    await auth.api.changePassword({
      body: {
        currentPassword: body.currentPassword,
        newPassword: body.newPassword,
        revokeOtherSessions: true
      },
      headers: await headers()
    });
    await prisma.user.update({
      where: { id: user.id },
      data: { mustChangePassword: false }
    });
    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "密码修改失败" },
      { status: 400 }
    );
  }
}
