import { NextResponse } from "next/server";
import {
  getAutomationSetting,
  toPublicAutomationSetting,
  updateAutomationSetting
} from "@/lib/automation-settings-service";
import { getCurrentBusinessUser, unauthorizedResponse } from "@/lib/auth-session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getCurrentBusinessUser();
  if (!user) return unauthorizedResponse();
  const setting = await getAutomationSetting(user.id);
  return NextResponse.json(toPublicAutomationSetting(setting));
}

export async function PATCH(request: Request) {
  const user = await getCurrentBusinessUser();
  if (!user) return unauthorizedResponse();
  const body = await request.json().catch(() => ({}));
  const setting = await updateAutomationSetting(user.id, body);
  return NextResponse.json(toPublicAutomationSetting(setting));
}
