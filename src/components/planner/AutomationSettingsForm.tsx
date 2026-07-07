"use client";

import { useRef, useState } from "react";
import { BellRing, Bot, Clock3, Eye, FileText, Loader2, Save, Send, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import type { AutomationDispatchType, PublicAutomationSetting, RobotProvider } from "@/lib/automation-settings-service";
import { cn } from "@/lib/utils";

type FormState = Omit<
  PublicAutomationSetting,
  "createdAt" | "updatedAt" | "hasRobotWebhookUrl" | "robotWebhookPreview" | "hasRobotSecret" | "robotSecretPreview"
> & {
  robotWebhookUrl: string;
  robotSecret: string;
  clearRobotWebhookUrl: boolean;
  clearRobotSecret: boolean;
};

type CustomMessagePreview = {
  ok: true;
  provider: string;
  target: string | null;
  date: string;
  time: string;
  message: string;
  usedTemplate: string;
  characterCount: number;
  unresolvedVariables: string[];
  variables: Record<string, string>;
};

const providerOptions: Array<{ value: RobotProvider; label: string; detail: string }> = [
  { value: "FEISHU", label: "飞书", detail: "自定义机器人 Webhook" },
  { value: "DINGTALK", label: "钉钉", detail: "群机器人 Webhook，可填签名密钥" },
  { value: "WECHAT_WORK", label: "企业微信群", detail: "企业微信/微信群机器人 Webhook" }
];

const dispatchOptions: Array<{ type: AutomationDispatchType; label: string; detail: string }> = [
  { type: "daily-todo", label: "发送今日待办", detail: "生成或读取今日待办并发送" },
  { type: "daily-todo-catchup", label: "测试补偿生成", detail: "今天仍无待办时，自动生成并发送到飞书" },
  { type: "daily-review", label: "发送回顾提醒", detail: "提醒核对今日完成情况" },
  { type: "work-report", label: "发送工作报告", detail: "汇总项目状态和回顾报告" }
];

const customVariableOptions = [
  { key: "date", label: "日期" },
  { key: "weekday", label: "星期" },
  { key: "time", label: "当前时间" },
  { key: "target", label: "目标群" },
  { key: "summary", label: "摘要" },
  { key: "todayPlanStatus", label: "计划状态" },
  { key: "todayTasks", label: "今日任务" },
  { key: "completedTasks", label: "完成任务" },
  { key: "deferredTasks", label: "延期任务" },
  { key: "activeProjects", label: "活跃项目" },
  { key: "workReview", label: "工作回顾" },
  { key: "studyReview", label: "学习回顾" },
  { key: "tomorrowSuggestion", label: "明日建议" },
  { key: "todayUrl", label: "今日链接" },
  { key: "reviewUrl", label: "回顾链接" }
];

const inputClassName =
  "h-9 w-full rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-950 outline-none transition placeholder:text-slate-400 focus:border-blue-300 focus:ring-2 focus:ring-blue-100";

const textareaClassName =
  "min-h-24 w-full resize-none rounded-md border border-slate-200 bg-white px-3 py-2 text-sm text-slate-950 outline-none transition placeholder:text-slate-400 focus:border-blue-300 focus:ring-2 focus:ring-blue-100";

function getCatchupTime(morningGenerateTime: string, delayMinutes: number) {
  const [hour, minute] = morningGenerateTime.split(":").map(Number);
  const total = ((hour * 60 + minute + delayMinutes) % 1440 + 1440) % 1440;
  return `${Math.floor(total / 60)
    .toString()
    .padStart(2, "0")}:${(total % 60).toString().padStart(2, "0")}`;
}

function getDefaultCustomTemplate() {
  return [
    "# PlanOS 自动化提醒",
    "",
    "{{date}} {{weekday}} {{time}}",
    "",
    "{{summary}}",
    "",
    "今日待办：",
    "{{todayTasks}}",
    "",
    "活跃项目：",
    "{{activeProjects}}",
    "",
    "打开今日看板：{{todayUrl}}"
  ].join("\n");
}

function toFormState(setting: PublicAutomationSetting): FormState {
  return {
    ...setting,
    robotProvider: setting.robotProvider as RobotProvider,
    robotWebhookUrl: "",
    robotSecret: "",
    clearRobotWebhookUrl: false,
    clearRobotSecret: false
  };
}

function CheckboxRow({
  label,
  detail,
  checked,
  onChange
}: {
  label: string;
  detail?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="flex items-start gap-3 rounded-md border border-slate-200 bg-white px-3 py-2">
      <input
        className="mt-1 h-4 w-4 rounded border-slate-300 text-slate-950"
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
      />
      <span>
        <span className="block text-sm font-semibold text-slate-900">{label}</span>
        {detail ? <span className="mt-0.5 block text-xs leading-5 text-slate-500">{detail}</span> : null}
      </span>
    </label>
  );
}

export function AutomationSettingsForm({ initialSetting }: { initialSetting: PublicAutomationSetting }) {
  const templateRef = useRef<HTMLTextAreaElement | null>(null);
  const [form, setForm] = useState<FormState>(() => toFormState(initialSetting));
  const [webhookPreview, setWebhookPreview] = useState(initialSetting.robotWebhookPreview);
  const [secretPreview, setSecretPreview] = useState(initialSetting.robotSecretPreview);
  const [saving, setSaving] = useState(false);
  const [previewing, setPreviewing] = useState(false);
  const [dispatching, setDispatching] = useState<AutomationDispatchType | null>(null);
  const [customPreview, setCustomPreview] = useState<CustomMessagePreview | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function insertVariable(variable: string) {
    const token = `{{${variable}}}`;
    const currentTemplate = form.customMessageTemplate ?? "";
    const textarea = templateRef.current;

    if (!textarea) {
      update("customMessageTemplate", `${currentTemplate}${currentTemplate ? "\n" : ""}${token}`);
      return;
    }

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const nextTemplate = `${currentTemplate.slice(0, start)}${token}${currentTemplate.slice(end)}`;
    update("customMessageTemplate", nextTemplate);
    window.requestAnimationFrame(() => {
      textarea.focus();
      textarea.setSelectionRange(start + token.length, start + token.length);
    });
  }

  async function previewCustomMessage() {
    setPreviewing(true);
    setError(null);
    setNotice(null);

    try {
      const response = await fetch("/api/automation/custom-preview", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ draft: form })
      });
      const data = (await response.json().catch(() => null)) as CustomMessagePreview | { error?: string } | null;
      if (!response.ok) throw new Error((data as { error?: string })?.error ?? "自定义消息预览失败");
      setCustomPreview(data as CustomMessagePreview);
      setNotice("自定义消息预览已生成，尚未发送");
    } catch (previewError) {
      setError(previewError instanceof Error ? previewError.message : "自定义消息预览失败");
    } finally {
      setPreviewing(false);
    }
  }

  async function saveSettings() {
    setSaving(true);
    setError(null);
    setNotice(null);

    try {
      const response = await fetch("/api/automation-settings", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(form)
      });
      const data = (await response.json().catch(() => null)) as PublicAutomationSetting | { error?: string } | null;
      if (!response.ok) throw new Error((data as { error?: string })?.error ?? "保存自动化设置失败");

      const saved = data as PublicAutomationSetting;
      setForm(toFormState(saved));
      setWebhookPreview(saved.robotWebhookPreview);
      setSecretPreview(saved.robotSecretPreview);
      setNotice("自动化设置已保存");
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "保存自动化设置失败");
    } finally {
      setSaving(false);
    }
  }

  async function dispatch(type: AutomationDispatchType) {
    setDispatching(type);
    setError(null);
    setNotice(null);

    try {
      const response = await fetch("/api/automation/dispatch", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(type === "custom" ? { type, draft: form } : { type })
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) throw new Error(data?.error ?? "机器人消息发送失败");
      setNotice(`${data.provider ?? "机器人"}消息已发送`);
      if (type === "custom" && data.message) {
        setCustomPreview((current) =>
          current
            ? { ...current, message: data.message, characterCount: data.message.length }
            : {
                ok: true,
                provider: data.provider ?? "机器人",
                target: data.target ?? form.robotTargetName,
                date: "",
                time: "",
                message: data.message,
                usedTemplate: form.customMessageTemplate ?? "",
                characterCount: data.message.length,
                unresolvedVariables: [],
                variables: {}
              }
        );
      }
    } catch (dispatchError) {
      setError(dispatchError instanceof Error ? dispatchError.message : "机器人消息发送失败");
    } finally {
      setDispatching(null);
    }
  }

  return (
    <div className="space-y-6">
      <section className="grid gap-4 lg:grid-cols-5">
        <div className="rounded-md border border-slate-200 bg-white px-4 py-3 shadow-soft">
          <div className="text-xs font-semibold text-slate-500">早间计划</div>
          <div className="mt-2 font-mono text-2xl font-bold text-slate-950">{form.morningGenerateTime}</div>
        </div>
        <div className="rounded-md border border-slate-200 bg-white px-4 py-3 shadow-soft">
          <div className="text-xs font-semibold text-slate-500">晚间回顾</div>
          <div className="mt-2 font-mono text-2xl font-bold text-slate-950">{form.eveningReviewTime}</div>
        </div>
        <div className="rounded-md border border-slate-200 bg-white px-4 py-3 shadow-soft">
          <div className="text-xs font-semibold text-slate-500">补偿生成</div>
          <div className="mt-2 font-mono text-2xl font-bold text-slate-950">
            {getCatchupTime(form.morningGenerateTime, form.missedDailyTodoDelayMinutes)}
          </div>
        </div>
        <div className="rounded-md border border-slate-200 bg-white px-4 py-3 shadow-soft">
          <div className="text-xs font-semibold text-slate-500">机器人状态</div>
          <div className="mt-2 text-2xl font-bold text-slate-950">{form.robotEnabled ? "开启" : "关闭"}</div>
        </div>
        <div className="rounded-md border border-slate-200 bg-white px-4 py-3 shadow-soft">
          <div className="text-xs font-semibold text-slate-500">发送渠道</div>
          <div className="mt-2 text-2xl font-bold text-slate-950">
            {providerOptions.find((item) => item.value === form.robotProvider)?.label ?? "未设置"}
          </div>
        </div>
      </section>

      <section className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_420px]">
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Clock3 className="h-4 w-4 text-blue-600" />
                定时提醒
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-3 md:grid-cols-2">
                <label className="block text-xs font-semibold text-slate-500">
                  每日待办生成时间
                  <input
                    className={cn(inputClassName, "mt-1")}
                    type="time"
                    value={form.morningGenerateTime}
                    onChange={(event) => update("morningGenerateTime", event.target.value)}
                  />
                </label>
                <label className="block text-xs font-semibold text-slate-500">
                  每日回顾提醒时间
                  <input
                    className={cn(inputClassName, "mt-1")}
                    type="time"
                    value={form.eveningReviewTime}
                    onChange={(event) => update("eveningReviewTime", event.target.value)}
                  />
                </label>
              </div>

              <div className="grid gap-3 md:grid-cols-2">
                <CheckboxRow
                  label="启用早间提醒"
                  detail="到时间后可由外部定时器调用发送今日待办"
                  checked={form.morningReminderEnabled}
                  onChange={(checked) => update("morningReminderEnabled", checked)}
                />
                <CheckboxRow
                  label="启用晚间提醒"
                  detail="到时间后提醒核对任务并生成回顾"
                  checked={form.eveningReminderEnabled}
                  onChange={(checked) => update("eveningReminderEnabled", checked)}
                />
                <CheckboxRow
                  label="AI 自动生成"
                  detail="发送今日待办时若当天无计划，会先生成草稿"
                  checked={form.aiAutoGenerate}
                  onChange={(checked) => update("aiAutoGenerate", checked)}
                />
                <CheckboxRow
                  label="未生成时自动补偿"
                  detail="早间提醒后仍无今日待办时，自动生成并发送到飞书"
                  checked={form.missedDailyTodoAutoGenerateEnabled}
                  onChange={(checked) => update("missedDailyTodoAutoGenerateEnabled", checked)}
                />
                <label className="block rounded-md border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-500">
                  补偿延迟（分钟）
                  <input
                    className={cn(inputClassName, "mt-1")}
                    type="number"
                    min={5}
                    max={180}
                    step={5}
                    value={form.missedDailyTodoDelayMinutes}
                    onChange={(event) => update("missedDailyTodoDelayMinutes", Number(event.target.value))}
                  />
                  <span className="mt-1 block text-xs font-normal leading-5 text-slate-500">
                    默认 30 分钟：09:00 提醒后，09:30 自动补生成。
                  </span>
                </label>
                <CheckboxRow
                  label="发布前需要确认"
                  detail="保留草稿状态，由用户确认后发布"
                  checked={form.requireConfirmation}
                  onChange={(checked) => update("requireConfirmation", checked)}
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Bot className="h-4 w-4 text-slate-700" />
                机器人渠道
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <CheckboxRow
                label="启用机器人发送"
                detail="开启后可通过飞书、钉钉或企业微信群机器人发送提醒"
                checked={form.robotEnabled}
                onChange={(checked) => update("robotEnabled", checked)}
              />

              <div className="grid gap-3 md:grid-cols-3">
                {providerOptions.map((provider) => (
                  <button
                    key={provider.value}
                    type="button"
                    className={cn(
                      "rounded-md border px-3 py-3 text-left transition hover:border-slate-300 hover:bg-slate-50",
                      form.robotProvider === provider.value
                        ? "border-blue-200 bg-blue-50"
                        : "border-slate-200 bg-white"
                    )}
                    onClick={() => update("robotProvider", provider.value)}
                  >
                    <div className="text-sm font-semibold text-slate-950">{provider.label}</div>
                    <div className="mt-1 text-xs leading-5 text-slate-500">{provider.detail}</div>
                  </button>
                ))}
              </div>

              <label className="block text-xs font-semibold text-slate-500">
                群名称 / 目标备注
                <input
                  className={cn(inputClassName, "mt-1")}
                  value={form.robotTargetName ?? ""}
                  onChange={(event) => update("robotTargetName", event.target.value)}
                  placeholder="例如：项目日报群"
                />
              </label>

              <label className="block text-xs font-semibold text-slate-500">
                Webhook URL
                <input
                  className={cn(inputClassName, "mt-1")}
                  value={form.robotWebhookUrl}
                  onChange={(event) => update("robotWebhookUrl", event.target.value)}
                  placeholder={webhookPreview ?? "粘贴机器人 Webhook URL"}
                />
              </label>
              {webhookPreview ? (
                <CheckboxRow
                  label="清除已保存 Webhook"
                  checked={form.clearRobotWebhookUrl}
                  onChange={(checked) => update("clearRobotWebhookUrl", checked)}
                />
              ) : null}

              <label className="block text-xs font-semibold text-slate-500">
                签名密钥
                <input
                  className={cn(inputClassName, "mt-1")}
                  value={form.robotSecret}
                  onChange={(event) => update("robotSecret", event.target.value)}
                  placeholder={secretPreview ?? "可选：钉钉/飞书安全设置 secret"}
                />
              </label>
              {secretPreview ? (
                <CheckboxRow
                  label="清除已保存密钥"
                  checked={form.clearRobotSecret}
                  onChange={(checked) => update("clearRobotSecret", checked)}
                />
              ) : null}

              <CheckboxRow
                label="发送时提醒所有人"
                checked={form.robotMentionAll}
                onChange={(checked) => update("robotMentionAll", checked)}
              />
            </CardContent>
          </Card>
        </div>

        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <BellRing className="h-4 w-4 text-amber-600" />
                发送内容
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <CheckboxRow
                label="发送今日待办"
                detail="早间提醒发送今日时间轴"
                checked={form.sendDailyTodo}
                onChange={(checked) => update("sendDailyTodo", checked)}
              />
              <CheckboxRow
                label="发送每日回顾"
                detail="晚间提醒发送回顾入口和完成概览"
                checked={form.sendDailyReview}
                onChange={(checked) => update("sendDailyReview", checked)}
              />
              <CheckboxRow
                label="自动生成工作报告"
                detail="汇总今日回顾、明日建议和活跃项目"
                checked={form.sendWorkReport}
                onChange={(checked) => update("sendWorkReport", checked)}
              />

              <div className="rounded-md border border-slate-200 bg-white p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 text-sm font-semibold text-slate-950">
                      <FileText className="h-4 w-4 text-slate-600" />
                      自定义消息模板
                    </div>
                    <p className="mt-1 text-xs leading-5 text-slate-500">
                      可插入动态变量，先预览最终文本，再测试发送到当前机器人渠道。
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => update("customMessageTemplate", getDefaultCustomTemplate())}
                  >
                    恢复默认
                  </Button>
                </div>

                <div className="mt-3 flex flex-wrap gap-2">
                  {customVariableOptions.map((variable) => (
                    <button
                      key={variable.key}
                      type="button"
                      className="rounded border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-medium text-slate-600 hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700"
                      onClick={() => insertVariable(variable.key)}
                      title={`插入 {{${variable.key}}}`}
                    >
                      {variable.label}
                    </button>
                  ))}
                </div>

                <textarea
                  ref={templateRef}
                  className={cn(textareaClassName, "mt-3 min-h-48 font-mono text-xs leading-5")}
                  value={form.customMessageTemplate ?? ""}
                  onChange={(event) => update("customMessageTemplate", event.target.value)}
                  placeholder={getDefaultCustomTemplate()}
                />

                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  <Button type="button" variant="secondary" onClick={previewCustomMessage} disabled={previewing}>
                    {previewing ? <Loader2 className="h-4 w-4 animate-spin" /> : <Eye className="h-4 w-4" />}
                    生成预览
                  </Button>
                  <Button type="button" onClick={() => dispatch("custom")} disabled={Boolean(dispatching)}>
                    {dispatching === "custom" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                    测试发送自定义消息
                  </Button>
                </div>
              </div>

              {customPreview ? (
                <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-semibold text-slate-500">
                      预览 · {customPreview.provider}
                      {customPreview.target ? ` · ${customPreview.target}` : ""}
                    </div>
                    <Badge className="border-slate-200 bg-white text-slate-600">
                      {customPreview.characterCount} 字
                    </Badge>
                  </div>
                  {customPreview.unresolvedVariables.length ? (
                    <div className="mt-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-700">
                      未支持变量：
                      {customPreview.unresolvedVariables.map((variable) => `{{${variable}}}`).join("、")}
                    </div>
                  ) : null}
                  <pre className="mt-3 max-h-80 overflow-auto whitespace-pre-wrap rounded-md border border-slate-200 bg-white p-3 text-xs leading-5 text-slate-700">
                    {customPreview.message}
                  </pre>
                </div>
              ) : null}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Send className="h-4 w-4 text-emerald-600" />
                立即发送
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {dispatchOptions.map((option) => (
                <button
                  key={option.type}
                  type="button"
                  className="flex w-full items-center justify-between gap-3 rounded-md border border-slate-200 bg-white px-3 py-2 text-left hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                  onClick={() => dispatch(option.type)}
                  disabled={Boolean(dispatching)}
                >
                  <span>
                    <span className="block text-sm font-semibold text-slate-950">{option.label}</span>
                    <span className="mt-0.5 block text-xs text-slate-500">{option.detail}</span>
                  </span>
                  {dispatching === option.type ? (
                    <Loader2 className="h-4 w-4 animate-spin text-slate-500" />
                  ) : (
                    <Send className="h-4 w-4 text-slate-400" />
                  )}
                </button>
              ))}

              <div className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-xs leading-5 text-slate-500">
                <div className="flex items-center gap-2 font-semibold text-slate-700">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  定时触发
                </div>
                <div className="mt-1">
                  页面负责保存设置和发送能力；服务器 cron 调用
                  <span className="font-mono"> /api/automation/tick</span> 后，会在补偿时间检查并自动生成/发送。
                </div>
              </div>
            </CardContent>
          </Card>

          {(notice || error) ? (
            <div
              className={cn(
                "rounded-md px-3 py-2 text-sm font-medium",
                error ? "bg-red-50 text-red-700" : "bg-emerald-50 text-emerald-700"
              )}
            >
              {error ?? notice}
            </div>
          ) : null}

          <Button className="w-full" type="button" onClick={saveSettings} disabled={saving}>
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
            保存自动化设置
          </Button>
        </div>
      </section>
    </div>
  );
}
