import { NextResponse } from "next/server";
import { getTodayDateString } from "@/lib/date";
import { getDailyPlan } from "@/lib/planner-service";
import { getCurrentBusinessUser, unauthorizedResponse } from "@/lib/auth-session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const user = await getCurrentBusinessUser();
  if (!user) return unauthorizedResponse();
  const { searchParams } = new URL(request.url);
  const date = searchParams.get("date") ?? getTodayDateString(new Date(), user.timezone);
  const plan = await getDailyPlan(user.id, date);
  return NextResponse.json(plan);
}
