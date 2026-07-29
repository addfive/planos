import { NextResponse } from "next/server";
import { dispatchAutomationMessage, type AutomationDispatchType } from "@/lib/automation-settings-service";
import { getCurrentBusinessUser, unauthorizedResponse } from "@/lib/auth-session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const dispatchTypes = new Set<AutomationDispatchType>([
  "daily-todo",
  "daily-todo-catchup",
  "daily-review",
  "work-report",
  "custom"
]);

export async function POST(request: Request) {
  const user = await getCurrentBusinessUser();
  if (!user) return unauthorizedResponse();
  const body = await request.json().catch(() => ({}));
  const type = dispatchTypes.has(body.type) ? body.type : "custom";

  try {
    const result = await dispatchAutomationMessage(user.id, user.timezone, type, body.draft ?? null);
    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "机器人消息发送失败" },
      { status: 400 }
    );
  }
}
