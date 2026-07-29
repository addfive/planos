import { NextResponse } from "next/server";
import { getCurrentBusinessUser, forbiddenResponse, unauthorizedResponse } from "@/lib/auth-session";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function GET() {
  const user = await getCurrentBusinessUser();
  if (!user) return unauthorizedResponse();
  if (user.role !== "admin") return forbiddenResponse();

  const users = await prisma.user.findMany({
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      banned: true,
      banReason: true,
      mustChangePassword: true,
      timezone: true,
      createdAt: true,
      _count: {
        select: {
          sessions: true
        }
      }
    }
  });

  return NextResponse.json(users);
}
