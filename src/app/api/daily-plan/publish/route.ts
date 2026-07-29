import { NextResponse } from "next/server";
import { getTodayDateString } from "@/lib/date";
import { publishDailyPlan } from "@/lib/planner-service";
import { getCurrentBusinessUser, unauthorizedResponse } from "@/lib/auth-session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const user = await getCurrentBusinessUser();
  if (!user) return unauthorizedResponse();
  const body = await request.json().catch(() => ({}));
  const date = body.date ?? getTodayDateString(new Date(), user.timezone);

  try {
    const plan = await publishDailyPlan(user.id, date);
    return NextResponse.json(plan);
  } catch {
    return NextResponse.json({ error: "No draft plan found for this date" }, { status: 404 });
  }
}
