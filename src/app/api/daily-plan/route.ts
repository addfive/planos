import { NextResponse } from "next/server";
import { getTodayDateString } from "@/lib/date";
import { getDailyPlan } from "@/lib/planner-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const date = searchParams.get("date") ?? getTodayDateString();
  const plan = await getDailyPlan(date);
  return NextResponse.json(plan);
}
