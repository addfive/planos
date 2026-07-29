import type { AiSetting, Prisma } from "@prisma/client";
import { DEFAULT_DAILY_PLAN_PROMPT, DEFAULT_PROJECT_PROMPT, getSkillPrompt } from "@/lib/ai-defaults";
import { prisma } from "@/lib/prisma";
import { decryptSecret, encryptSecret } from "@/lib/secret-crypto";

const DEFAULT_SETTING = {
  enabled: false,
  providerName: "OpenAI Compatible",
  baseUrl: "https://api.openai.com/v1",
  model: "gpt-4o-mini",
  temperature: 0.2,
  skillMode: "project-driven-planner",
  skillPrompt: getSkillPrompt("project-driven-planner"),
  projectPrompt: DEFAULT_PROJECT_PROMPT,
  dailyPlanPrompt: DEFAULT_DAILY_PLAN_PROMPT
} satisfies Omit<Prisma.AiSettingUncheckedCreateInput, "id" | "userId" | "apiKey">;

export type PublicAiSetting = Omit<AiSetting, "apiKey" | "userId" | "createdAt" | "updatedAt"> & {
  hasApiKey: boolean;
  apiKeyPreview: string | null;
  createdAt: string;
  updatedAt: string;
};

export type AiSettingUpdateInput = {
  enabled?: boolean;
  providerName?: string;
  baseUrl?: string;
  apiKey?: string;
  clearApiKey?: boolean;
  model?: string;
  temperature?: number;
  skillMode?: string;
  skillPrompt?: string;
  projectPrompt?: string;
  dailyPlanPrompt?: string;
};

function withDecryptedApiKey(setting: AiSetting): AiSetting {
  return {
    ...setting,
    apiKey: decryptSecret(setting.apiKey)
  };
}

export async function getAiSetting(userId: string) {
  const setting = await prisma.aiSetting.upsert({
    where: { userId },
    update: {},
    create: {
      userId,
      ...DEFAULT_SETTING
    }
  });
  return withDecryptedApiKey(setting);
}

export function toPublicAiSetting(setting: AiSetting): PublicAiSetting {
  return {
    id: setting.id,
    enabled: setting.enabled,
    providerName: setting.providerName,
    baseUrl: setting.baseUrl,
    model: setting.model,
    temperature: setting.temperature,
    skillMode: setting.skillMode,
    skillPrompt: setting.skillPrompt,
    projectPrompt: setting.projectPrompt,
    dailyPlanPrompt: setting.dailyPlanPrompt,
    hasApiKey: Boolean(setting.apiKey),
    apiKeyPreview: setting.apiKey ? `已保存：****${setting.apiKey.slice(-4)}` : null,
    createdAt: setting.createdAt.toISOString(),
    updatedAt: setting.updatedAt.toISOString()
  };
}

export async function updateAiSetting(userId: string, input: AiSettingUpdateInput) {
  const data: Prisma.AiSettingUncheckedUpdateInput = {
    enabled: input.enabled,
    providerName: input.providerName?.trim() || undefined,
    baseUrl: input.baseUrl?.trim() || undefined,
    model: input.model?.trim() || undefined,
    temperature: typeof input.temperature === "number" ? Math.min(2, Math.max(0, input.temperature)) : undefined,
    skillMode: input.skillMode?.trim() || undefined,
    skillPrompt: input.skillPrompt === undefined ? undefined : input.skillPrompt,
    projectPrompt: input.projectPrompt?.trim() || undefined,
    dailyPlanPrompt: input.dailyPlanPrompt?.trim() || undefined
  };

  if (input.clearApiKey) {
    data.apiKey = null;
  } else if (input.apiKey?.trim()) {
    data.apiKey = encryptSecret(input.apiKey);
  }

  const setting = await prisma.aiSetting.upsert({
    where: { userId },
    update: data,
    create: {
      userId,
      ...DEFAULT_SETTING,
      enabled: input.enabled ?? DEFAULT_SETTING.enabled,
      providerName: input.providerName?.trim() || DEFAULT_SETTING.providerName,
      baseUrl: input.baseUrl?.trim() || DEFAULT_SETTING.baseUrl,
      apiKey: encryptSecret(input.apiKey),
      model: input.model?.trim() || DEFAULT_SETTING.model,
      temperature: typeof input.temperature === "number" ? Math.min(2, Math.max(0, input.temperature)) : 0.2,
      skillMode: input.skillMode?.trim() || DEFAULT_SETTING.skillMode,
      skillPrompt: input.skillPrompt ?? DEFAULT_SETTING.skillPrompt,
      projectPrompt: input.projectPrompt?.trim() || DEFAULT_SETTING.projectPrompt,
      dailyPlanPrompt: input.dailyPlanPrompt?.trim() || DEFAULT_SETTING.dailyPlanPrompt
    }
  });

  return withDecryptedApiKey(setting);
}
