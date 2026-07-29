import { NextResponse } from "next/server";
import { getTodayDateString } from "@/lib/date";
import { generateDailyPlan } from "@/lib/planner-service";
import { getCurrentBusinessUser, unauthorizedResponse } from "@/lib/auth-session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const user = await getCurrentBusinessUser();
  if (!user) return unauthorizedResponse();
  const body = await request.json().catch(() => ({}));
  const date = body.date ?? getTodayDateString(new Date(), user.timezone);
  try {
    const plan = await generateDailyPlan(user.id, date);
    return NextResponse.json(plan, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "今日计划生成失败" },
      { status: 502 }
    );
  }
}
