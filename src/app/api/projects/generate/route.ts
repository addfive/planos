import { NextResponse } from "next/server";
import { getAiSetting } from "@/lib/ai-settings-service";
import { prisma } from "@/lib/prisma";
import { generateProjectDraftWithSetting } from "@/lib/project-ai-service";
import { getCurrentBusinessUser, unauthorizedResponse } from "@/lib/auth-session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const user = await getCurrentBusinessUser();
  if (!user) return unauthorizedResponse();
  const body = await request.json().catch(() => ({}));
  const setting = await getAiSetting(user.id);
  const input = {
    prompt: body.prompt,
    type: body.type
  };

  let generation;
  try {
    generation = await generateProjectDraftWithSetting(input, setting);
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "项目生成失败" },
      { status: 502 }
    );
  }

  await prisma.aiGenerationLog.create({
    data: {
      userId: user.id,
      kind: "PROJECT_DRAFT",
      model: generation.model,
      inputJson: JSON.stringify(input),
      outputJson: JSON.stringify({
        provider: generation.provider,
        usedRealLlm: generation.usedRealLlm,
        output: generation.draft
      })
    }
  });

  return NextResponse.json(
    {
      ...generation.draft,
      aiProvider: generation.provider,
      aiModel: generation.model,
      usedRealLlm: generation.usedRealLlm
    },
    { status: 201 }
  );
}
