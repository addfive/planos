import type { AiSetting, Prisma } from "@prisma/client";
import { DEFAULT_DAILY_PLAN_PROMPT, DEFAULT_PROJECT_PROMPT, getSkillPrompt } from "@/lib/ai-defaults";
import { prisma } from "@/lib/prisma";

const DEFAULT_SETTING = {
  singletonKey: "default",
  enabled: false,
  providerName: "OpenAI Compatible",
  baseUrl: "https://api.openai.com/v1",
  model: "gpt-4o-mini",
  temperature: 0.2,
  skillMode: "project-driven-planner",
  skillPrompt: getSkillPrompt("project-driven-planner"),
  projectPrompt: DEFAULT_PROJECT_PROMPT,
  dailyPlanPrompt: DEFAULT_DAILY_PLAN_PROMPT
} satisfies Omit<Prisma.AiSettingCreateInput, "apiKey">;

export type PublicAiSetting = Omit<AiSetting, "apiKey" | "createdAt" | "updatedAt"> & {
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

export async function ensureAiSettingTable() {
  await prisma.$executeRawUnsafe(`CREATE TABLE IF NOT EXISTS AiSetting (
    id TEXT NOT NULL PRIMARY KEY,
    singletonKey TEXT NOT NULL DEFAULT 'default',
    enabled BOOLEAN NOT NULL DEFAULT false,
    providerName TEXT NOT NULL DEFAULT 'OpenAI Compatible',
    baseUrl TEXT NOT NULL DEFAULT 'https://api.openai.com/v1',
    apiKey TEXT,
    model TEXT NOT NULL DEFAULT 'gpt-4o-mini',
    temperature REAL NOT NULL DEFAULT 0.2,
    skillMode TEXT NOT NULL DEFAULT 'project-driven-planner',
    skillPrompt TEXT,
    projectPrompt TEXT NOT NULL,
    dailyPlanPrompt TEXT NOT NULL,
    createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updatedAt DATETIME NOT NULL
  )`);
  await prisma.$executeRawUnsafe(
    "CREATE UNIQUE INDEX IF NOT EXISTS AiSetting_singletonKey_key ON AiSetting(singletonKey)"
  );
}

export async function getAiSetting() {
  await ensureAiSettingTable();
  return prisma.aiSetting.upsert({
    where: { singletonKey: "default" },
    update: {},
    create: DEFAULT_SETTING
  });
}

export function toPublicAiSetting(setting: AiSetting): PublicAiSetting {
  return {
    id: setting.id,
    singletonKey: setting.singletonKey,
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

export async function updateAiSetting(input: AiSettingUpdateInput) {
  await ensureAiSettingTable();

  const data: Prisma.AiSettingUpdateInput = {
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
    data.apiKey = input.apiKey.trim();
  }

  return prisma.aiSetting.upsert({
    where: { singletonKey: "default" },
    update: data,
    create: {
      ...DEFAULT_SETTING,
      enabled: input.enabled ?? DEFAULT_SETTING.enabled,
      providerName: input.providerName?.trim() || DEFAULT_SETTING.providerName,
      baseUrl: input.baseUrl?.trim() || DEFAULT_SETTING.baseUrl,
      apiKey: input.apiKey?.trim() || undefined,
      model: input.model?.trim() || DEFAULT_SETTING.model,
      temperature: typeof input.temperature === "number" ? Math.min(2, Math.max(0, input.temperature)) : 0.2,
      skillMode: input.skillMode?.trim() || DEFAULT_SETTING.skillMode,
      skillPrompt: input.skillPrompt ?? DEFAULT_SETTING.skillPrompt,
      projectPrompt: input.projectPrompt?.trim() || DEFAULT_SETTING.projectPrompt,
      dailyPlanPrompt: input.dailyPlanPrompt?.trim() || DEFAULT_SETTING.dailyPlanPrompt
    }
  });
}
