import { NextResponse } from "next/server";
import { getAiSetting, toPublicAiSetting, updateAiSetting } from "@/lib/ai-settings-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const setting = await getAiSetting();
  return NextResponse.json(toPublicAiSetting(setting));
}

export async function PATCH(request: Request) {
  const body = await request.json().catch(() => ({}));
  const setting = await updateAiSetting(body);
  return NextResponse.json(toPublicAiSetting(setting));
}
