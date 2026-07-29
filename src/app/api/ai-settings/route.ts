import { NextResponse } from "next/server";
import { getAiSetting, toPublicAiSetting, updateAiSetting } from "@/lib/ai-settings-service";
import { getCurrentBusinessUser, unauthorizedResponse } from "@/lib/auth-session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getCurrentBusinessUser();
  if (!user) return unauthorizedResponse();
  const setting = await getAiSetting(user.id);
  return NextResponse.json(toPublicAiSetting(setting));
}

export async function PATCH(request: Request) {
  const user = await getCurrentBusinessUser();
  if (!user) return unauthorizedResponse();
  const body = await request.json().catch(() => ({}));
  const setting = await updateAiSetting(user.id, body);
  return NextResponse.json(toPublicAiSetting(setting));
}
