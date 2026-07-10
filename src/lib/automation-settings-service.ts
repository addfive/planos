import crypto from "crypto";
import type { AutomationSetting, Prisma } from "@prisma/client";
import { getTodayDateString } from "@/lib/date";
import { generateDailyPlan, getDailyPlan } from "@/lib/planner-service";
import { prisma } from "@/lib/prisma";
import { getDailyReview } from "@/lib/review-service";

export type RobotProvider = "FEISHU" | "DINGTALK" | "WECHAT_WORK";
export type AutomationDispatchType = "daily-todo" | "daily-todo-catchup" | "daily-review" | "work-report" | "custom";

type TableColumn = {
  name: string;
};

type DailyPlanWithItems = NonNullable<Awaited<ReturnType<typeof getDailyPlan>>>;

export type PublicAutomationSetting = Omit<AutomationSetting, "robotWebhookUrl" | "robotSecret" | "createdAt" | "updatedAt"> & {
  hasRobotWebhookUrl: boolean;
  robotWebhookPreview: string | null;
  hasRobotSecret: boolean;
  robotSecretPreview: string | null;
  catchupGenerateTime: string;
  createdAt: string;
  updatedAt: string;
};

export type AutomationSettingUpdateInput = {
  morningGenerateTime?: string;
  eveningReviewTime?: string;
  aiAutoGenerate?: boolean;
  requireConfirmation?: boolean;
  robotEnabled?: boolean;
  robotProvider?: RobotProvider;
  robotTargetName?: string | null;
  robotWebhookUrl?: string | null;
  clearRobotWebhookUrl?: boolean;
  robotSecret?: string | null;
  clearRobotSecret?: boolean;
  robotMentionAll?: boolean;
  morningReminderEnabled?: boolean;
  eveningReminderEnabled?: boolean;
  missedDailyTodoAutoGenerateEnabled?: boolean;
  missedDailyTodoDelayMinutes?: number | string;
  sendDailyTodo?: boolean;
  sendDailyReview?: boolean;
  sendWorkReport?: boolean;
  customMessageTemplate?: string | null;
};

export type AutomationMessageDraftInput = Pick<
  AutomationSettingUpdateInput,
  | "robotProvider"
  | "robotTargetName"
  | "robotWebhookUrl"
  | "clearRobotWebhookUrl"
  | "robotSecret"
  | "clearRobotSecret"
  | "robotMentionAll"
  | "customMessageTemplate"
>;

export type CustomAutomationMessagePreview = {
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

export type MissedDailyTodoCatchupResult = {
  ok: true;
  status: "sent" | "skipped";
  date: string;
  checkedAt: string;
  triggerTime: string;
  reason?: string;
  provider?: RobotProvider;
  message?: string;
  planId?: string;
  itemCount?: number;
};

export type ScheduledAutomationResult = {
  ok: true;
  status: "sent" | "skipped";
  type: "morning-reminder" | "evening-review";
  date: string;
  checkedAt: string;
  triggerTime: string;
  provider?: RobotProvider;
  reason?: string;
  message?: string;
};

const DEFAULT_SETTING = {
  singletonKey: "default",
  morningGenerateTime: "09:00",
  eveningReviewTime: "21:00",
  aiAutoGenerate: true,
  requireConfirmation: true,
  robotEnabled: false,
  robotProvider: "FEISHU",
  robotMentionAll: false,
  morningReminderEnabled: true,
  eveningReminderEnabled: true,
  missedDailyTodoAutoGenerateEnabled: true,
  missedDailyTodoDelayMinutes: 30,
  sendDailyTodo: true,
  sendDailyReview: true,
  sendWorkReport: false
} satisfies Prisma.AutomationSettingCreateInput;

function isTime(value?: string | null) {
  return typeof value === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

function cleanOptional(value?: string | null) {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

function normalizeDelayMinutes(value?: number | string | null) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return undefined;
  return Math.min(180, Math.max(5, Math.round(parsed)));
}

function maskUrl(value?: string | null) {
  if (!value) return null;
  try {
    const url = new URL(value);
    return `${url.origin}${url.pathname.slice(0, 18)}...`;
  } catch {
    return value.length > 16 ? `${value.slice(0, 10)}...${value.slice(-4)}` : "已保存";
  }
}

function maskSecret(value?: string | null) {
  if (!value) return null;
  return `已保存：****${value.slice(-4)}`;
}

function normalizeProvider(value?: string | null): RobotProvider {
  return value === "DINGTALK" || value === "WECHAT_WORK" || value === "FEISHU" ? value : "FEISHU";
}

function providerLabel(provider: string) {
  const labels: Record<string, string> = {
    FEISHU: "飞书",
    DINGTALK: "钉钉",
    WECHAT_WORK: "企业微信"
  };
  return labels[provider] ?? provider;
}

function timeToMinutes(value: string) {
  const [hour, minute] = value.split(":").map(Number);
  return hour * 60 + minute;
}

function minutesToTime(total: number) {
  const normalized = ((total % 1440) + 1440) % 1440;
  const hour = Math.floor(normalized / 60)
    .toString()
    .padStart(2, "0");
  const minute = (normalized % 60).toString().padStart(2, "0");
  return `${hour}:${minute}`;
}

function addMinutesToClock(time: string, minutes: number) {
  return minutesToTime(timeToMinutes(time) + minutes);
}

function getShanghaiTimeString(date = new Date()) {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Shanghai",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false
  }).format(date);
}

function isAtOrAfterTime(currentTime: string, targetTime: string) {
  return timeToMinutes(currentTime) >= timeToMinutes(targetTime);
}

function getReminderWindowMinutes() {
  const parsed = Number(process.env.AUTOMATION_REMINDER_WINDOW_MINUTES);
  if (!Number.isFinite(parsed)) return 15;
  return Math.min(180, Math.max(5, Math.round(parsed)));
}

function isWithinReminderWindow(currentTime: string, targetTime: string) {
  const elapsed = timeToMinutes(currentTime) - timeToMinutes(targetTime);
  return elapsed >= 0 && elapsed <= getReminderWindowMinutes();
}

function getCatchupGenerateTime(setting: Pick<AutomationSetting, "morningGenerateTime" | "missedDailyTodoDelayMinutes">) {
  return addMinutesToClock(setting.morningGenerateTime, setting.missedDailyTodoDelayMinutes);
}

function addDingTalkSign(webhookUrl: string, secret?: string | null) {
  if (!secret?.trim()) return webhookUrl;
  const timestamp = Date.now();
  const stringToSign = `${timestamp}\n${secret.trim()}`;
  const sign = encodeURIComponent(crypto.createHmac("sha256", secret.trim()).update(stringToSign).digest("base64"));
  const separator = webhookUrl.includes("?") ? "&" : "?";
  return `${webhookUrl}${separator}timestamp=${timestamp}&sign=${sign}`;
}

function getFeishuSign(secret?: string | null) {
  if (!secret?.trim()) return null;
  const timestamp = Math.floor(Date.now() / 1000).toString();
  const sign = crypto.createHmac("sha256", `${timestamp}\n${secret.trim()}`).update("").digest("base64");
  return { timestamp, sign };
}

async function getColumnNames(tableName: string) {
  const columns = await prisma.$queryRawUnsafe<TableColumn[]>(`PRAGMA table_info(${tableName})`);
  return new Set(columns.map((column) => column.name));
}

async function addMissingColumns(tableName: string, columns: Record<string, string>) {
  const existingColumns = await getColumnNames(tableName);

  for (const [name, definition] of Object.entries(columns)) {
    if (existingColumns.has(name)) continue;
    await prisma.$executeRawUnsafe(`ALTER TABLE ${tableName} ADD COLUMN ${name} ${definition}`);
  }
}

let schemaReady: Promise<void> | null = null;

async function upgradeAutomationSettingSchema() {
  await addMissingColumns("AutomationSetting", {
    robotEnabled: "BOOLEAN NOT NULL DEFAULT false",
    robotProvider: "TEXT NOT NULL DEFAULT 'FEISHU'",
    robotTargetName: "TEXT",
    robotWebhookUrl: "TEXT",
    robotSecret: "TEXT",
    robotMentionAll: "BOOLEAN NOT NULL DEFAULT false",
    morningReminderEnabled: "BOOLEAN NOT NULL DEFAULT true",
    eveningReminderEnabled: "BOOLEAN NOT NULL DEFAULT true",
    missedDailyTodoAutoGenerateEnabled: "BOOLEAN NOT NULL DEFAULT true",
    missedDailyTodoDelayMinutes: "INTEGER NOT NULL DEFAULT 30",
    sendDailyTodo: "BOOLEAN NOT NULL DEFAULT true",
    sendDailyReview: "BOOLEAN NOT NULL DEFAULT true",
    sendWorkReport: "BOOLEAN NOT NULL DEFAULT false",
    customMessageTemplate: "TEXT"
  });
}

export async function ensureAutomationSettingSchema() {
  schemaReady ??= upgradeAutomationSettingSchema();
  return schemaReady;
}

export async function getAutomationSetting() {
  await ensureAutomationSettingSchema();
  return prisma.automationSetting.upsert({
    where: { singletonKey: "default" },
    update: {},
    create: DEFAULT_SETTING
  });
}

export function toPublicAutomationSetting(setting: AutomationSetting): PublicAutomationSetting {
  return {
    id: setting.id,
    singletonKey: setting.singletonKey,
    morningGenerateTime: setting.morningGenerateTime,
    eveningReviewTime: setting.eveningReviewTime,
    aiAutoGenerate: setting.aiAutoGenerate,
    requireConfirmation: setting.requireConfirmation,
    robotEnabled: setting.robotEnabled,
    robotProvider: setting.robotProvider,
    robotTargetName: setting.robotTargetName,
    robotMentionAll: setting.robotMentionAll,
    morningReminderEnabled: setting.morningReminderEnabled,
    eveningReminderEnabled: setting.eveningReminderEnabled,
    missedDailyTodoAutoGenerateEnabled: setting.missedDailyTodoAutoGenerateEnabled,
    missedDailyTodoDelayMinutes: setting.missedDailyTodoDelayMinutes,
    sendDailyTodo: setting.sendDailyTodo,
    sendDailyReview: setting.sendDailyReview,
    sendWorkReport: setting.sendWorkReport,
    customMessageTemplate: setting.customMessageTemplate,
    hasRobotWebhookUrl: Boolean(setting.robotWebhookUrl),
    robotWebhookPreview: maskUrl(setting.robotWebhookUrl),
    hasRobotSecret: Boolean(setting.robotSecret),
    robotSecretPreview: maskSecret(setting.robotSecret),
    catchupGenerateTime: getCatchupGenerateTime(setting),
    createdAt: setting.createdAt.toISOString(),
    updatedAt: setting.updatedAt.toISOString()
  };
}

export async function updateAutomationSetting(input: AutomationSettingUpdateInput) {
  await ensureAutomationSettingSchema();

  const data: Prisma.AutomationSettingUpdateInput = {
    morningGenerateTime: isTime(input.morningGenerateTime) ? input.morningGenerateTime : undefined,
    eveningReviewTime: isTime(input.eveningReviewTime) ? input.eveningReviewTime : undefined,
    aiAutoGenerate: input.aiAutoGenerate,
    requireConfirmation: input.requireConfirmation,
    robotEnabled: input.robotEnabled,
    robotProvider: input.robotProvider ? normalizeProvider(input.robotProvider) : undefined,
    robotTargetName: input.robotTargetName === undefined ? undefined : cleanOptional(input.robotTargetName),
    robotMentionAll: input.robotMentionAll,
    morningReminderEnabled: input.morningReminderEnabled,
    eveningReminderEnabled: input.eveningReminderEnabled,
    missedDailyTodoAutoGenerateEnabled: input.missedDailyTodoAutoGenerateEnabled,
    missedDailyTodoDelayMinutes: normalizeDelayMinutes(input.missedDailyTodoDelayMinutes),
    sendDailyTodo: input.sendDailyTodo,
    sendDailyReview: input.sendDailyReview,
    sendWorkReport: input.sendWorkReport,
    customMessageTemplate: input.customMessageTemplate === undefined ? undefined : cleanOptional(input.customMessageTemplate)
  };

  if (input.clearRobotWebhookUrl) {
    data.robotWebhookUrl = null;
  } else if (input.robotWebhookUrl?.trim()) {
    data.robotWebhookUrl = input.robotWebhookUrl.trim();
  }

  if (input.clearRobotSecret) {
    data.robotSecret = null;
  } else if (input.robotSecret?.trim()) {
    data.robotSecret = input.robotSecret.trim();
  }

  return prisma.automationSetting.upsert({
    where: { singletonKey: "default" },
    update: data,
    create: {
      ...DEFAULT_SETTING,
      morningGenerateTime: isTime(input.morningGenerateTime) ? input.morningGenerateTime : DEFAULT_SETTING.morningGenerateTime,
      eveningReviewTime: isTime(input.eveningReviewTime) ? input.eveningReviewTime : DEFAULT_SETTING.eveningReviewTime,
      aiAutoGenerate: input.aiAutoGenerate ?? DEFAULT_SETTING.aiAutoGenerate,
      requireConfirmation: input.requireConfirmation ?? DEFAULT_SETTING.requireConfirmation,
      robotEnabled: input.robotEnabled ?? DEFAULT_SETTING.robotEnabled,
      robotProvider: normalizeProvider(input.robotProvider),
      robotTargetName: cleanOptional(input.robotTargetName),
      robotWebhookUrl: cleanOptional(input.robotWebhookUrl),
      robotSecret: cleanOptional(input.robotSecret),
      robotMentionAll: input.robotMentionAll ?? DEFAULT_SETTING.robotMentionAll,
      morningReminderEnabled: input.morningReminderEnabled ?? DEFAULT_SETTING.morningReminderEnabled,
      eveningReminderEnabled: input.eveningReminderEnabled ?? DEFAULT_SETTING.eveningReminderEnabled,
      missedDailyTodoAutoGenerateEnabled:
        input.missedDailyTodoAutoGenerateEnabled ?? DEFAULT_SETTING.missedDailyTodoAutoGenerateEnabled,
      missedDailyTodoDelayMinutes: normalizeDelayMinutes(input.missedDailyTodoDelayMinutes) ?? DEFAULT_SETTING.missedDailyTodoDelayMinutes,
      sendDailyTodo: input.sendDailyTodo ?? DEFAULT_SETTING.sendDailyTodo,
      sendDailyReview: input.sendDailyReview ?? DEFAULT_SETTING.sendDailyReview,
      sendWorkReport: input.sendWorkReport ?? DEFAULT_SETTING.sendWorkReport,
      customMessageTemplate: cleanOptional(input.customMessageTemplate)
    }
  });
}

const DEFAULT_CUSTOM_MESSAGE_TEMPLATE = [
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
  "打开 PlanOS：{{todayUrl}}"
].join("\n");

function renderCustomTemplate(template: string, context: Record<string, string>) {
  const unresolvedVariables = new Set<string>();
  const message = template.replace(/\{\{\s*([a-zA-Z0-9_.-]+)\s*\}\}/g, (match, key: string) => {
    if (Object.prototype.hasOwnProperty.call(context, key)) return context[key] ?? "";
    unresolvedVariables.add(key);
    return match;
  });

  return {
    message,
    unresolvedVariables: Array.from(unresolvedVariables)
  };
}

function safeLines(lines: Array<string | null | undefined>, emptyText: string) {
  const value = lines.filter((line): line is string => Boolean(line?.trim())).join("\n");
  return value || emptyText;
}

function statusLabel(status: string) {
  const labels: Record<string, string> = {
    DRAFT: "草稿待确认",
    PUBLISHED: "已发布待执行/回顾",
    REVIEWED: "已回顾",
    TODO: "未开始",
    DOING: "进行中",
    DONE: "已完成",
    DEFERRED: "延期"
  };
  return labels[status] ?? status;
}

function getWeekdayLabel(date = new Date()) {
  return new Intl.DateTimeFormat("zh-CN", {
    timeZone: "Asia/Shanghai",
    weekday: "long"
  }).format(date);
}

function buildDailyPlanLine(plan?: DailyPlanWithItems | null) {
  if (!plan) return "今天还没有生成每日待办。";
  return `${plan.date}：${plan.items.length} 项任务，状态 ${statusLabel(plan.status)}。${plan.summary ?? ""}`.trim();
}

function formatPlanTaskLines(plan: DailyPlanWithItems | null | undefined, filter?: "completed" | "deferred") {
  const items = (plan?.items ?? []).filter((item) => {
    const status = item.reviewStatus ?? item.task.status;
    if (filter === "completed") return status === "DONE";
    if (filter === "deferred") return status === "DEFERRED" || status === "TODO";
    return true;
  });

  return safeLines(
    items.slice(0, 12).map((item, index) => {
      const status = item.reviewStatus ?? item.task.status;
      return `${index + 1}. ${item.startTime}-${item.endTime} [${item.task.priority}] ${item.task.title}（${item.task.project.name}，${statusLabel(status)}）`;
    }),
    filter === "completed" ? "暂无已完成任务。" : filter === "deferred" ? "暂无延期或未开始任务。" : "暂无今日任务。"
  );
}

async function buildActiveProjectLines() {
  const projects = await prisma.project.findMany({
    where: { status: "ACTIVE" },
    include: { tasks: true },
    orderBy: [{ priority: "asc" }, { deadline: "asc" }]
  });

  return safeLines(
    projects.slice(0, 10).map((project, index) => {
      const unfinished = project.tasks.filter((task) => task.status !== "DONE").length;
      const deadline = project.deadline
        ? new Intl.DateTimeFormat("zh-CN", {
            timeZone: "Asia/Shanghai",
            month: "2-digit",
            day: "2-digit"
          }).format(project.deadline)
        : "未设截止";
      return `${index + 1}. ${project.name}：${project.progress}% · ${project.currentStage ?? "未设阶段"} · ${deadline} · 未完成 ${unfinished} 项`;
    }),
    "暂无活跃项目。"
  );
}

function applyAutomationDraft(setting: AutomationSetting, draft?: AutomationMessageDraftInput | null): AutomationSetting {
  if (!draft) return setting;

  return {
    ...setting,
    robotProvider: draft.robotProvider ? normalizeProvider(draft.robotProvider) : setting.robotProvider,
    robotTargetName: draft.robotTargetName === undefined ? setting.robotTargetName : cleanOptional(draft.robotTargetName),
    robotWebhookUrl: draft.clearRobotWebhookUrl
      ? null
      : draft.robotWebhookUrl?.trim()
        ? draft.robotWebhookUrl.trim()
        : setting.robotWebhookUrl,
    robotSecret: draft.clearRobotSecret ? null : draft.robotSecret?.trim() ? draft.robotSecret.trim() : setting.robotSecret,
    robotMentionAll: draft.robotMentionAll ?? setting.robotMentionAll,
    customMessageTemplate:
      draft.customMessageTemplate === undefined ? setting.customMessageTemplate : cleanOptional(draft.customMessageTemplate)
  };
}

function appUrl(path: string) {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "");
  return baseUrl ? `${baseUrl}${path}` : `PlanOS ${path}`;
}

async function renderCustomAutomationMessage(setting: AutomationSetting): Promise<CustomAutomationMessagePreview> {
  const date = getTodayDateString();
  const now = new Date();
  const time = new Intl.DateTimeFormat("zh-CN", {
    timeZone: "Asia/Shanghai",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false
  }).format(now);
  const [plan, review, activeProjects] = await Promise.all([
    getDailyPlan(date),
    getDailyReview(date),
    buildActiveProjectLines()
  ]);

  const context: Record<string, string> = {
    date,
    time,
    weekday: getWeekdayLabel(now),
    target: setting.robotTargetName ?? providerLabel(setting.robotProvider),
    provider: providerLabel(setting.robotProvider),
    summary: review?.reviewSummary ?? plan?.summary ?? buildDailyPlanLine(plan),
    todayPlanStatus: buildDailyPlanLine(plan),
    todayTasks: formatPlanTaskLines(plan),
    completedTasks: formatPlanTaskLines(review ?? plan, "completed"),
    deferredTasks: formatPlanTaskLines(review ?? plan, "deferred"),
    activeProjects,
    workReview: review?.workReviewSummary ?? "暂无工作回顾。",
    studyReview: review?.studyReviewSummary ?? "暂无学习回顾。",
    tomorrowSuggestion: review?.tomorrowSuggestion ?? "暂无明日建议。",
    todayUrl: appUrl("/today"),
    reviewUrl: appUrl("/review"),
    projectsUrl: appUrl("/projects"),
    automationUrl: appUrl("/automation")
  };
  const usedTemplate = setting.customMessageTemplate?.trim() || DEFAULT_CUSTOM_MESSAGE_TEMPLATE;
  const rendered = renderCustomTemplate(usedTemplate, context);

  return {
    ok: true,
    provider: providerLabel(setting.robotProvider),
    target: setting.robotTargetName,
    date,
    time,
    message: rendered.message,
    usedTemplate,
    characterCount: rendered.message.length,
    unresolvedVariables: rendered.unresolvedVariables,
    variables: context
  };
}

function renderPlanItems(plan?: DailyPlanWithItems | null) {
  if (!plan?.items.length) return "暂无任务。";
  return plan.items
    .map(
      (item, index) =>
        `${index + 1}. ${item.startTime}-${item.endTime} [${item.task.priority}] ${item.task.title}（${item.task.project.name}）`
    )
    .join("\n");
}

async function buildDailyTodoMessage(setting: AutomationSetting, date: string) {
  let plan = await getDailyPlan(date);
  if (!plan && setting.aiAutoGenerate) {
    plan = await generateDailyPlan(date);
  }

  if (!plan) {
    return `# 今日待办提醒\n\n${date} 还没有生成今日待办。请打开 PlanOS 生成计划：${appUrl("/today")}`;
  }

  return [
    `# 今日待办 ${date}`,
    "",
    plan.status === "DRAFT" && setting.requireConfirmation ? "状态：已生成草稿，等待确认发布。" : `状态：${plan.status}`,
    plan.summary ? `摘要：${plan.summary}` : "",
    "",
    renderPlanItems(plan),
    "",
    `打开 PlanOS：${appUrl("/today")}`
  ]
    .filter(Boolean)
    .join("\n");
}

async function buildDailyReviewMessage(date: string) {
  const plan = await getDailyReview(date);
  if (!plan) {
    return `# 每日回顾提醒\n\n${date} 还没有今日待办，请先生成计划再回顾：${appUrl("/review")}`;
  }

  const doneCount = plan.items.filter((item) => (item.reviewStatus ?? item.task.status) === "DONE").length;
  const deferredCount = plan.items.filter((item) => ["TODO", "DEFERRED"].includes(item.reviewStatus ?? item.task.status)).length;

  return [
    `# 每日回顾 ${date}`,
    "",
    `今日计划 ${plan.items.length} 项，已完成 ${doneCount} 项，待处理/延期 ${deferredCount} 项。`,
    plan.reviewSummary ? `总结：${plan.reviewSummary}` : "请打开 PlanOS 核对每条任务的完成情况、实际耗时和新情况。",
    "",
    `打开 PlanOS：${appUrl("/review")}`
  ].join("\n");
}

async function buildWorkReportMessage(date: string) {
  const review = await getDailyReview(date);
  const activeProjects = await prisma.project.findMany({
    where: { status: "ACTIVE" },
    include: { tasks: true },
    orderBy: [{ priority: "asc" }, { deadline: "asc" }]
  });

  const projectLines = activeProjects
    .slice(0, 8)
    .map((project) => {
      const unfinished = project.tasks.filter((task) => task.status !== "DONE").length;
      return `- ${project.name}：${project.progress}% · ${project.currentStage ?? "未设置阶段"} · 未完成 ${unfinished} 项`;
    })
    .join("\n");

  return [
    `# 工作报告 ${date}`,
    "",
    review?.workReviewSummary ? `工作回顾：${review.workReviewSummary}` : "工作回顾：今日尚未完成每日回顾。",
    review?.tomorrowSuggestion ? `明日建议：${review.tomorrowSuggestion}` : "",
    "",
    "活跃项目：",
    projectLines || "暂无活跃项目。"
  ]
    .filter(Boolean)
    .join("\n");
}

function buildMissedDailyTodoMessage(date: string, triggerTime: string, plan: DailyPlanWithItems | null) {
  return [
    `# 今日待办已自动补生成`,
    "",
    `${date} ${triggerTime} 检查到今天仍未生成每日待办，PlanOS 已基于项目进度自动生成一份今日计划。`,
    plan?.summary ? `摘要：${plan.summary}` : "",
    "",
    renderPlanItems(plan),
    "",
    `打开 PlanOS：${appUrl("/today")}`
  ]
    .filter(Boolean)
    .join("\n");
}

async function buildMorningReminderMessage(setting: AutomationSetting, date: string) {
  const plan = await getDailyPlan(date);
  if (plan?.items.length) {
    return [
      `# PlanOS 早间计划 ${date}`,
      "",
      plan.status === "DRAFT" && setting.requireConfirmation ? "状态：已生成草稿，等待确认发布。" : `状态：${plan.status}`,
      plan.summary ? `摘要：${plan.summary}` : "",
      "",
      renderPlanItems(plan),
      "",
      `打开 PlanOS：${appUrl("/today")}`
    ]
      .filter(Boolean)
      .join("\n");
  }

  return [
    `# PlanOS 早间计划提醒 ${date}`,
    "",
    `现在是 ${setting.morningGenerateTime}，今天的每日待办还没有生成。`,
    "请打开 PlanOS 生成并确认今天的执行时间轴。",
    setting.missedDailyTodoAutoGenerateEnabled
      ? `如果到 ${getCatchupGenerateTime(setting)} 仍未生成，PlanOS 会自动补生成并发送。`
      : "",
    "",
    `打开 PlanOS：${appUrl("/today")}`
  ]
    .filter(Boolean)
    .join("\n");
}

async function buildAutomationMessage(setting: AutomationSetting, type: AutomationDispatchType) {
  const date = getTodayDateString();

  if (type === "daily-todo") return buildDailyTodoMessage(setting, date);
  if (type === "daily-review") return buildDailyReviewMessage(date);
  if (type === "work-report") return buildWorkReportMessage(date);

  const preview = await renderCustomAutomationMessage(setting);
  if (preview.unresolvedVariables.length) {
    throw new Error(`自定义模板包含未支持变量：${preview.unresolvedVariables.map((item) => `{{${item}}}`).join("、")}`);
  }
  return preview.message;
}

async function postRobotMessage(setting: AutomationSetting, message: string) {
  const webhookUrl = setting.robotWebhookUrl?.trim();
  if (!webhookUrl) throw new Error("请先填写机器人 Webhook URL");

  const provider = normalizeProvider(setting.robotProvider);
  let endpoint = webhookUrl;
  let payload: unknown;

  if (provider === "FEISHU") {
    payload = {
      msg_type: "text",
      content: {
        text: `${setting.robotMentionAll ? '<at user_id="all">所有人</at>\n' : ""}${message}`
      },
      ...getFeishuSign(setting.robotSecret)
    };
  } else if (provider === "DINGTALK") {
    endpoint = addDingTalkSign(webhookUrl, setting.robotSecret);
    payload = {
      msgtype: "markdown",
      markdown: {
        title: "PlanOS 自动化提醒",
        text: message
      },
      at: {
        isAtAll: setting.robotMentionAll
      }
    };
  } else {
    payload = {
      msgtype: "text",
      text: {
        content: message,
        mentioned_list: setting.robotMentionAll ? ["@all"] : []
      }
    };
  }

  const response = await fetch(endpoint, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload)
  });
  const responseText = await response.text();

  if (!response.ok) {
    throw new Error(`${providerLabel(provider)}机器人发送失败：HTTP ${response.status} ${responseText.slice(0, 240)}`);
  }

  return responseText;
}

async function hasAutomationLogForDate(kind: string, date: string) {
  const log = await prisma.aiGenerationLog.findFirst({
    where: {
      kind,
      inputJson: {
        contains: `"date":"${date}"`
      }
    },
    orderBy: { createdAt: "desc" }
  });
  return Boolean(log);
}

async function writeAutomationLog(kind: string, input: Record<string, unknown>, output: Record<string, unknown>) {
  return prisma.aiGenerationLog.create({
    data: {
      kind,
      model: "automation-webhook",
      inputJson: JSON.stringify(input),
      outputJson: JSON.stringify(output)
    }
  });
}

function skippedScheduledAutomation(
  type: ScheduledAutomationResult["type"],
  setting: AutomationSetting,
  date: string,
  checkedAt: string,
  triggerTime: string,
  reason: string
): ScheduledAutomationResult {
  return {
    ok: true,
    status: "skipped",
    type,
    date,
    checkedAt,
    triggerTime,
    provider: normalizeProvider(setting.robotProvider),
    reason
  };
}

export async function runMorningReminder(options: { now?: Date; ignoreTimeWindow?: boolean } = {}): Promise<ScheduledAutomationResult> {
  const setting = await getAutomationSetting();
  const now = options.now ?? new Date();
  const date = getTodayDateString(now);
  const checkedAt = getShanghaiTimeString(now);
  const triggerTime = setting.morningGenerateTime;
  const type = "morning-reminder";

  const skipped = (reason: string) => skippedScheduledAutomation(type, setting, date, checkedAt, triggerTime, reason);

  if (!setting.morningReminderEnabled) return skipped("Morning reminder disabled");
  if (!setting.sendDailyTodo) return skipped("Daily todo sending disabled");
  if (!setting.robotEnabled) return skipped("Robot sending disabled");
  if (!setting.robotWebhookUrl?.trim()) return skipped("Robot webhook missing");
  if (!options.ignoreTimeWindow && !isWithinReminderWindow(checkedAt, triggerTime)) {
    return skipped(`Outside morning reminder window ${triggerTime}`);
  }
  if (await hasAutomationLogForDate("AUTOMATION_MORNING_REMINDER", date)) {
    return skipped("Morning reminder already sent today");
  }

  const message = await buildMorningReminderMessage(setting, date);
  const responseText = await postRobotMessage(setting, message);

  await writeAutomationLog(
    "AUTOMATION_MORNING_REMINDER",
    {
      date,
      checkedAt,
      triggerTime,
      provider: setting.robotProvider,
      target: setting.robotTargetName
    },
    {
      ok: true,
      response: responseText.slice(0, 600),
      messagePreview: message.slice(0, 600)
    }
  );

  return {
    ok: true,
    status: "sent",
    type,
    date,
    checkedAt,
    triggerTime,
    provider: normalizeProvider(setting.robotProvider),
    message
  };
}

export async function runEveningReviewReminder(
  options: { now?: Date; ignoreTimeWindow?: boolean } = {}
): Promise<ScheduledAutomationResult> {
  const setting = await getAutomationSetting();
  const now = options.now ?? new Date();
  const date = getTodayDateString(now);
  const checkedAt = getShanghaiTimeString(now);
  const triggerTime = setting.eveningReviewTime;
  const type = "evening-review";

  const skipped = (reason: string) => skippedScheduledAutomation(type, setting, date, checkedAt, triggerTime, reason);

  if (!setting.eveningReminderEnabled) return skipped("Evening review reminder disabled");
  if (!setting.sendDailyReview) return skipped("Daily review sending disabled");
  if (!setting.robotEnabled) return skipped("Robot sending disabled");
  if (!setting.robotWebhookUrl?.trim()) return skipped("Robot webhook missing");
  if (!options.ignoreTimeWindow && !isWithinReminderWindow(checkedAt, triggerTime)) {
    return skipped(`Outside evening review window ${triggerTime}`);
  }
  if (await hasAutomationLogForDate("AUTOMATION_EVENING_REVIEW_REMINDER", date)) {
    return skipped("Evening review reminder already sent today");
  }

  const message = await buildDailyReviewMessage(date);
  const responseText = await postRobotMessage(setting, message);

  await writeAutomationLog(
    "AUTOMATION_EVENING_REVIEW_REMINDER",
    {
      date,
      checkedAt,
      triggerTime,
      provider: setting.robotProvider,
      target: setting.robotTargetName
    },
    {
      ok: true,
      response: responseText.slice(0, 600),
      messagePreview: message.slice(0, 600)
    }
  );

  return {
    ok: true,
    status: "sent",
    type,
    date,
    checkedAt,
    triggerTime,
    provider: normalizeProvider(setting.robotProvider),
    message
  };
}

export async function runMissedDailyTodoCatchup(options: { now?: Date; ignoreTimeWindow?: boolean } = {}): Promise<MissedDailyTodoCatchupResult> {
  const setting = await getAutomationSetting();
  const now = options.now ?? new Date();
  const date = getTodayDateString(now);
  const checkedAt = getShanghaiTimeString(now);
  const triggerTime = getCatchupGenerateTime(setting);

  const skipped = (reason: string): MissedDailyTodoCatchupResult => ({
    ok: true,
    status: "skipped",
    date,
    checkedAt,
    triggerTime,
    provider: normalizeProvider(setting.robotProvider),
    reason
  });

  if (!setting.missedDailyTodoAutoGenerateEnabled) return skipped("9:30 补偿生成未启用");
  if (!setting.morningReminderEnabled) return skipped("早间提醒未启用");
  if (!setting.aiAutoGenerate) return skipped("AI 自动生成未启用");
  if (!setting.sendDailyTodo) return skipped("发送今日待办未启用");
  if (!setting.robotEnabled) return skipped("机器人提醒未启用");
  if (normalizeProvider(setting.robotProvider) !== "FEISHU") return skipped("9:30 补偿发送要求机器人渠道为飞书");
  if (!setting.robotWebhookUrl?.trim()) return skipped("未配置飞书机器人 Webhook");
  if (!options.ignoreTimeWindow && !isAtOrAfterTime(checkedAt, triggerTime)) return skipped(`尚未到补偿生成时间 ${triggerTime}`);

  const existingPlan = await getDailyPlan(date);
  if (existingPlan?.items.length) return skipped("今天已经有每日待办，不重复生成");
  if (await hasAutomationLogForDate("AUTOMATION_MISSED_DAILY_TODO", date)) return skipped("今天已经执行过补偿发送，不重复发送");

  const generatedPlan = await generateDailyPlan(date);
  const message = buildMissedDailyTodoMessage(date, triggerTime, generatedPlan);
  const responseText = await postRobotMessage(setting, message);

  await prisma.aiGenerationLog.create({
    data: {
      kind: "AUTOMATION_MISSED_DAILY_TODO",
      model: "automation-webhook",
      inputJson: JSON.stringify({
        date,
        checkedAt,
        triggerTime,
        provider: setting.robotProvider,
        target: setting.robotTargetName,
        planId: generatedPlan?.id
      }),
      outputJson: JSON.stringify({
        ok: true,
        response: responseText.slice(0, 600),
        messagePreview: message.slice(0, 600)
      })
    }
  });

  return {
    ok: true,
    status: "sent",
    date,
    checkedAt,
    triggerTime,
    provider: "FEISHU",
    message,
    planId: generatedPlan?.id,
    itemCount: generatedPlan?.items.length ?? 0
  };
}

export async function runAutomationTick(options: { now?: Date } = {}) {
  const morningReminder = await runMorningReminder(options);
  const missedDailyTodo = await runMissedDailyTodoCatchup(options);
  const eveningReview = await runEveningReviewReminder(options);

  return {
    ok: true,
    checkedAt: missedDailyTodo.checkedAt,
    date: missedDailyTodo.date,
    morningReminder,
    missedDailyTodo,
    eveningReview
  };
}

export async function previewCustomAutomationMessage(draft?: AutomationMessageDraftInput | null) {
  const setting = applyAutomationDraft(await getAutomationSetting(), draft);
  return renderCustomAutomationMessage(setting);
}

export async function dispatchAutomationMessage(type: AutomationDispatchType, draft?: AutomationMessageDraftInput | null) {
  if (type === "daily-todo-catchup") {
    const result = await runMissedDailyTodoCatchup({ ignoreTimeWindow: true });
    return {
      ok: true,
      provider: providerLabel(result.provider ?? "FEISHU"),
      target: null,
      message: result.status === "sent" ? result.message : result.reason
    };
  }

  const setting = applyAutomationDraft(await getAutomationSetting(), type === "custom" ? draft : null);
  if (!setting.robotEnabled) throw new Error("机器人提醒尚未启用");

  const message = await buildAutomationMessage(setting, type);
  const responseText = await postRobotMessage(setting, message);

  await prisma.aiGenerationLog.create({
    data: {
      kind: "ROBOT_DISPATCH",
      model: "automation-webhook",
      inputJson: JSON.stringify({
        type,
        provider: setting.robotProvider,
        target: setting.robotTargetName,
        mentionAll: setting.robotMentionAll,
        usedDraft: type === "custom" && Boolean(draft)
      }),
      outputJson: JSON.stringify({
        ok: true,
        response: responseText.slice(0, 600),
        messagePreview: message.slice(0, 600)
      })
    }
  });

  return {
    ok: true,
    provider: providerLabel(setting.robotProvider),
    target: setting.robotTargetName,
    message
  };
}
