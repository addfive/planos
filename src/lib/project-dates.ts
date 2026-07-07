type ProjectScheduleInput = {
  prompt?: string | null;
  description?: string | null;
  name?: string | null;
  scheduleBaseDate?: string | null;
};

function pad(value: number) {
  return String(value).padStart(2, "0");
}

export function toDateInput(date: Date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function todayDateInput() {
  return toDateInput(new Date());
}

function createDateInput(year: number, month: number, day: number) {
  const date = new Date(year, month - 1, day);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) {
    return null;
  }
  return toDateInput(date);
}

export function normalizeDateInput(value: unknown) {
  if (typeof value !== "string") return null;
  const match = value.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  return createDateInput(Number(match[1]), Number(match[2]), Number(match[3]));
}

function explicitDateFromMatch(match: RegExpMatchArray, now: Date, hasYear: boolean) {
  const year = hasYear ? Number(match[1]) : now.getFullYear();
  const month = hasYear ? Number(match[2]) : Number(match[1]);
  const day = hasYear ? Number(match[3] ?? 1) : Number(match[2] ?? 1);
  return createDateInput(year, month, day);
}

export function extractExplicitStartDate(text: string | null | undefined, now = new Date()) {
  if (!text?.trim()) return null;
  const source = text.replace(/\s+/g, " ");

  const yearFirstPatterns = [
    /(?:起始|开始|启动|开工|从)\s*(?:时间|日期|日)?\s*(?:为|是|在|:|：)?\s*(\d{4})[年./-](\d{1,2})(?:[月./-](\d{1,2})日?)?/,
    /(\d{4})[年./-](\d{1,2})(?:[月./-](\d{1,2})日?)?\s*(?:起始|开始|启动|开工|起)/
  ];
  for (const pattern of yearFirstPatterns) {
    const match = source.match(pattern);
    const date = match ? explicitDateFromMatch(match, now, true) : null;
    if (date) return date;
  }

  const monthFirstPatterns = [
    /(?:起始|开始|启动|开工|从)\s*(?:时间|日期|日)?\s*(?:为|是|在|:|：)?\s*(\d{1,2})[月./-](\d{1,2})?日?/,
    /(\d{1,2})[月./-](\d{1,2})?日?\s*(?:起始|开始|启动|开工|起)/
  ];
  for (const pattern of monthFirstPatterns) {
    const match = source.match(pattern);
    const date = match ? explicitDateFromMatch(match, now, false) : null;
    if (date) return date;
  }

  return null;
}

export function resolveProjectSchedule(input: ProjectScheduleInput, now = new Date()) {
  const createdDate = toDateInput(now);
  const text = [input.prompt, input.description, input.name].filter(Boolean).join("\n");
  const explicitStartDate = extractExplicitStartDate(text, now);
  const providedBaseDate = normalizeDateInput(input.scheduleBaseDate);
  const baseDate = providedBaseDate ?? explicitStartDate ?? createdDate;

  return {
    createdDate,
    baseDate,
    explicitStartDate
  };
}

export function addDaysToDateInput(baseDate: string, days: number) {
  const normalized = normalizeDateInput(baseDate) ?? todayDateInput();
  const [year, month, day] = normalized.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  date.setDate(date.getDate() + days);
  return toDateInput(date);
}

export function normalizeScheduleDate(value: unknown, fallback: string, baseDate: string) {
  const normalized = normalizeDateInput(value);
  if (!normalized) return fallback;
  return normalized < baseDate ? fallback : normalized;
}
