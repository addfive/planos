import { NextResponse } from "next/server";
import { getAiSetting } from "@/lib/ai-settings-service";
import { callLlmJson } from "@/lib/llm-api";
import { getCurrentBusinessUser, unauthorizedResponse } from "@/lib/auth-session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST() {
  const user = await getCurrentBusinessUser();
  if (!user) return unauthorizedResponse();
  const setting = await getAiSetting(user.id);

  try {
    const result = await callLlmJson<{ ok?: boolean; message?: string }>({
      setting,
      maxTokens: 120,
      messages: [
        {
          role: "system",
          content: "你是连接测试助手。只返回 JSON：{\"ok\":true,\"message\":\"连接成功\"}"
        },
        { role: "user", content: "请测试当前模型是否可用。" }
      ]
    });

    return NextResponse.json({
      ok: Boolean(result.ok),
      message: result.message ?? "连接成功",
      model: setting.model,
      provider: setting.providerName
    });
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "LLM 连接测试失败" },
      { status: 502 }
    );
  }
}
