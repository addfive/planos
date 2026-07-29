export function getTodayDateString(date = new Date(), timeZone = "Asia/Shanghai") {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(date);
}

export function formatDateLabel(dateString?: string | Date | null, timeZone = "Asia/Shanghai") {
  if (!dateString) return "未设置";
  const date = typeof dateString === "string" ? new Date(dateString) : dateString;
  return new Intl.DateTimeFormat("zh-CN", {
    timeZone,
    month: "2-digit",
    day: "2-digit"
  }).format(date);
}

export function addMinutesToTime(startTime: string, minutes: number) {
  const [hour, minute] = startTime.split(":").map(Number);
  const total = hour * 60 + minute + minutes;
  const hh = Math.floor(total / 60)
    .toString()
    .padStart(2, "0");
  const mm = (total % 60).toString().padStart(2, "0");
  return `${hh}:${mm}`;
}

export function getDayPeriod(startTime: string) {
  const hour = Number(startTime.split(":")[0]);
  if (hour < 12) return "上午";
  if (hour < 18) return "下午";
  return "晚上";
}
