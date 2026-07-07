import { NextResponse } from "next/server";
import { getTodayDateString } from "@/lib/date";
import { completeDailyReview, getDailyReview } from "@/lib/review-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const date = searchParams.get("date") ?? getTodayDateString();
  const plan = await getDailyReview(date);

  return NextResponse.json(plan);
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));

  try {
    const result = await completeDailyReview({
      date: body.date ?? getTodayDateString(),
      reviewNotes: body.reviewNotes,
      reviewNewSituation: body.reviewNewSituation,
      items: body.items
    });

    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "每日回顾提交失败" },
      { status: 400 }
    );
  }
}
