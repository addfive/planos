import { NextResponse } from "next/server";
import { runAutomationTick } from "@/lib/automation-settings-service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function hasValidToken(request: Request) {
  const expectedToken = process.env.AUTOMATION_TICK_TOKEN?.trim();
  if (!expectedToken) return true;

  const url = new URL(request.url);
  return request.headers.get("x-automation-token") === expectedToken || url.searchParams.get("token") === expectedToken;
}

async function handleTick(request: Request) {
  if (!hasValidToken(request)) {
    return NextResponse.json({ ok: false, error: "Invalid automation token" }, { status: 401 });
  }

  try {
    const result = await runAutomationTick();
    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "Automation tick failed" },
      { status: 500 }
    );
  }
}

export async function GET(request: Request) {
  return handleTick(request);
}

export async function POST(request: Request) {
  return handleTick(request);
}
