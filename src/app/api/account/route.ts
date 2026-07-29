import { NextResponse } from "next/server";
import { getCurrentBusinessUser, unauthorizedResponse } from "@/lib/auth-session";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

function isValidTimeZone(value: string) {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: value }).format();
    return true;
  } catch {
    return false;
  }
}

export async function PATCH(request: Request) {
  const user = await getCurrentBusinessUser();
  if (!user) return unauthorizedResponse();
  const body = await request.json().catch(() => ({}));
  const timezone = typeof body.timezone === "string" ? body.timezone.trim() : "";
  if (!timezone || !isValidTimeZone(timezone)) {
    return NextResponse.json({ error: "无效时区" }, { status: 400 });
  }

  await prisma.user.update({
    where: { id: user.id },
    data: { timezone }
  });
  return NextResponse.json({ ok: true, timezone });
}
