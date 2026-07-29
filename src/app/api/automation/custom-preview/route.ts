import { NextResponse } from "next/server";
import { previewCustomAutomationMessage } from "@/lib/automation-settings-service";
import { getCurrentBusinessUser, unauthorizedResponse } from "@/lib/auth-session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const user = await getCurrentBusinessUser();
  if (!user) return unauthorizedResponse();
  const body = await request.json().catch(() => ({}));

  try {
    const result = await previewCustomAutomationMessage(user.id, user.timezone, body.draft ?? body);
    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "自定义消息预览失败" },
      { status: 400 }
    );
  }
}
