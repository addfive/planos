import { NextResponse } from "next/server";
import {
  getAutomationSetting,
  toPublicAutomationSetting,
  updateAutomationSetting
} from "@/lib/automation-settings-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const setting = await getAutomationSetting();
  return NextResponse.json(toPublicAutomationSetting(setting));
}

export async function PATCH(request: Request) {
  const body = await request.json().catch(() => ({}));
  const setting = await updateAutomationSetting(body);
  return NextResponse.json(toPublicAutomationSetting(setting));
}
