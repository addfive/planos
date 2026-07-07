"use client";

import { useState } from "react";
import { CheckCircle2, KeyRound, Loader2, RotateCcw, Save, Sparkles, TestTube2 } from "lucide-react";
import { AI_SKILL_PRESETS, DEFAULT_DAILY_PLAN_PROMPT, DEFAULT_PROJECT_PROMPT } from "@/lib/ai-defaults";
import type { PublicAiSetting } from "@/lib/ai-settings-service";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { cn } from "@/lib/utils";

type FormState = Omit<PublicAiSetting, "hasApiKey" | "apiKeyPreview" | "createdAt" | "updatedAt"> & {
  apiKey: string;
  clearApiKey: boolean;
};

const inputClassName =
  "h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-950 outline-none transition placeholder:text-slate-400 focus:border-blue-300 focus:ring-2 focus:ring-blue-100";

const textareaClassName =
  "min-h-44 w-full resize-y rounded-md border border-slate-200 bg-white px-3 py-2 font-mono text-xs leading-5 text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-blue-300 focus:ring-2 focus:ring-blue-100";

function toFormState(setting: PublicAiSetting): FormState {
  return {
    id: setting.id,
    singletonKey: setting.singletonKey,
    enabled: setting.enabled,
    providerName: setting.providerName,
    baseUrl: setting.baseUrl,
    apiKey: "",
    clearApiKey: false,
    model: setting.model,
    temperature: setting.temperature,
    skillMode: setting.skillMode,
    skillPrompt: setting.skillPrompt,
    projectPrompt: setting.projectPrompt,
    dailyPlanPrompt: setting.dailyPlanPrompt
  };
}

export function AiSettingsForm({ initialSetting }: { initialSetting: PublicAiSetting }) {
  const [form, setForm] = useState<FormState>(() => toFormState(initialSetting));
  const [hasApiKey, setHasApiKey] = useState(initialSetting.hasApiKey);
  const [apiKeyPreview, setApiKeyPreview] = useState(initialSetting.apiKeyPreview);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function handleSkillChange(skillMode: string) {
    const preset = AI_SKILL_PRESETS.find((item) => item.id === skillMode);
    setForm((current) => ({
      ...current,
      skillMode,
      skillPrompt: preset?.prompt ?? current.skillPrompt
    }));
  }

  async function handleSave() {
    setSaving(true);
    setError(null);
    setMessage(null);

    try {
      const response = await fetch("/api/ai-settings", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          enabled: form.enabled,
          providerName: form.providerName,
          baseUrl: form.baseUrl,
          apiKey: form.apiKey,
          clearApiKey: form.clearApiKey,
          model: form.model,
          temperature: form.temperature,
          skillMode: form.skillMode,
          skillPrompt: form.skillPrompt,
          projectPrompt: form.projectPrompt,
          dailyPlanPrompt: form.dailyPlanPrompt
        })
      });

      if (!response.ok) {
        const data = await response.json().catch(() => null);
        throw new Error(data?.error ?? "保存失败");
      }

      const saved = (await response.json()) as PublicAiSetting;
      setForm(toFormState(saved));
      setHasApiKey(saved.hasApiKey);
      setApiKeyPreview(saved.apiKeyPreview);
      setMessage("AI 配置已保存");
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "保存失败");
    } finally {
      setSaving(false);
    }
  }

  async function handleTest() {
    setTesting(true);
    setError(null);
    setMessage(null);

    try {
      const response = await fetch("/api/ai-settings/test", { method: "POST" });
      const data = await response.json().catch(() => null);
      if (!response.ok) throw new Error(data?.error ?? "连接测试失败");
      setMessage(`${data.provider} / ${data.model}：${data.message ?? "连接成功"}`);
    } catch (testError) {
      setError(testError instanceof Error ? testError.message : "连接测试失败");
    } finally {
      setTesting(false);
    }
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-4">
          <div>
            <CardTitle className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-blue-600" />
              LLM API 配置
            </CardTitle>
            <p className="mt-1 text-xs text-slate-500">项目生成和今日待办会共用这套模型配置。</p>
          </div>
          <Badge
            className={cn(
              "shrink-0",
              form.enabled && hasApiKey
                ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                : "border-slate-200 bg-slate-50 text-slate-600"
            )}
          >
            {form.enabled && hasApiKey ? "真实 LLM" : "Mock 回退"}
          </Badge>
        </CardHeader>
        <CardContent className="space-y-4">
          <label className="flex items-center justify-between gap-3 rounded-md border border-slate-200 bg-slate-50 px-3 py-2">
            <span>
              <span className="block text-sm font-semibold text-slate-900">启用真实 LLM</span>
              <span className="block text-xs text-slate-500">关闭时保留本地 Mock 生成器。</span>
            </span>
            <input
              type="checkbox"
              className="h-4 w-4"
              checked={form.enabled}
              onChange={(event) => update("enabled", event.target.checked)}
            />
          </label>

          <div className="grid gap-3 lg:grid-cols-2">
            <label className="block text-xs font-semibold text-slate-500">
              Provider
              <input
                className={cn(inputClassName, "mt-1")}
                value={form.providerName}
                onChange={(event) => update("providerName", event.target.value)}
                placeholder="OpenAI Compatible"
              />
            </label>
            <label className="block text-xs font-semibold text-slate-500">
              Model
              <input
                className={cn(inputClassName, "mt-1")}
                value={form.model}
                onChange={(event) => update("model", event.target.value)}
                placeholder="gpt-4o-mini / deepseek-chat / qwen-plus"
              />
            </label>
          </div>

          <label className="block text-xs font-semibold text-slate-500">
            Base URL
            <input
              className={cn(inputClassName, "mt-1")}
              value={form.baseUrl}
              onChange={(event) => update("baseUrl", event.target.value)}
              placeholder="https://api.openai.com/v1"
            />
          </label>

          <div className="grid gap-3 lg:grid-cols-[1fr_140px]">
            <label className="block text-xs font-semibold text-slate-500">
              API Key
              <input
                className={cn(inputClassName, "mt-1")}
                value={form.apiKey}
                onChange={(event) => update("apiKey", event.target.value)}
                type="password"
                placeholder={apiKeyPreview ?? "粘贴 API Key，保存后不会回显"}
              />
            </label>
            <label className="block text-xs font-semibold text-slate-500">
              Temperature
              <input
                className={cn(inputClassName, "mt-1")}
                value={form.temperature}
                onChange={(event) => update("temperature", Number(event.target.value))}
                type="number"
                min="0"
                max="2"
                step="0.1"
              />
            </label>
          </div>

          <label className="flex items-center gap-2 text-xs font-medium text-slate-600">
            <input
              type="checkbox"
              className="h-4 w-4"
              checked={form.clearApiKey}
              onChange={(event) => update("clearApiKey", event.target.checked)}
            />
            清除已保存的 API Key
          </label>

          <div className="flex flex-wrap items-center justify-end gap-2">
            <Button type="button" variant="secondary" onClick={handleTest} disabled={testing || saving}>
              {testing ? <Loader2 className="h-4 w-4 animate-spin" /> : <TestTube2 className="h-4 w-4" />}
              测试连接
            </Button>
            <Button type="button" onClick={handleSave} disabled={saving || testing}>
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              保存配置
            </Button>
          </div>

          {(message || error) ? (
            <div
              className={cn(
                "flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium",
                error ? "bg-red-50 text-red-700" : "bg-emerald-50 text-emerald-700"
              )}
            >
              {!error ? <CheckCircle2 className="h-4 w-4" /> : null}
              {error ?? message}
            </div>
          ) : null}
        </CardContent>
      </Card>

      <section className="grid gap-6 xl:grid-cols-[360px_minmax(0,1fr)]">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-violet-600" />
              采用 Skill
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <select
              className={inputClassName}
              value={form.skillMode}
              onChange={(event) => handleSkillChange(event.target.value)}
            >
              {AI_SKILL_PRESETS.map((preset) => (
                <option key={preset.id} value={preset.id}>
                  {preset.label}
                </option>
              ))}
            </select>
            <textarea
              className={cn(textareaClassName, "min-h-52")}
              value={form.skillPrompt ?? ""}
              onChange={(event) => update("skillPrompt", event.target.value)}
              placeholder="补充项目拆解或每日计划策略"
            />
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>项目生成 Prompt</CardTitle>
              <Button type="button" variant="ghost" size="sm" onClick={() => update("projectPrompt", DEFAULT_PROJECT_PROMPT)}>
                <RotateCcw className="h-4 w-4" />
                默认
              </Button>
            </CardHeader>
            <CardContent>
              <textarea
                className={textareaClassName}
                value={form.projectPrompt}
                onChange={(event) => update("projectPrompt", event.target.value)}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>每日待办 Prompt</CardTitle>
              <Button type="button" variant="ghost" size="sm" onClick={() => update("dailyPlanPrompt", DEFAULT_DAILY_PLAN_PROMPT)}>
                <RotateCcw className="h-4 w-4" />
                默认
              </Button>
            </CardHeader>
            <CardContent>
              <textarea
                className={textareaClassName}
                value={form.dailyPlanPrompt}
                onChange={(event) => update("dailyPlanPrompt", event.target.value)}
              />
            </CardContent>
          </Card>
        </div>
      </section>
    </div>
  );
}
