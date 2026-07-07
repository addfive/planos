import { NextResponse } from "next/server";
import { getTodayDateString } from "@/lib/date";
import { publishDailyPlan } from "@/lib/planner-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  const date = body.date ?? getTodayDateString();

  try {
    const plan = await publishDailyPlan(date);
    return NextResponse.json(plan);
  } catch {
    return NextResponse.json({ error: "No draft plan found for this date" }, { status: 404 });
  }
}
