import ExcelJS from "exceljs";
import type { DailyPlanStatus, PlanSource, ProjectStatus, ProjectType, TaskPriority, TaskStatus } from "@prisma/client";
import { dailyPlanStatusLabel, projectStatusLabel, projectTypeLabel, taskStatusLabel } from "@/lib/labels";
import { prisma } from "@/lib/prisma";

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export type ExportDateRange = {
  start: string;
  end: string;
  days: number;
};

export type ProjectExportResult = {
  buffer: Buffer;
  counts: {
    projects: number;
    tasks: number;
    executions: number;
    reviews: number;
  };
};

function parseDateOnly(value: string) {
  if (!DATE_PATTERN.test(value)) {
    return null;
  }

  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value ? null : date;
}

export function validateExportDateRange(start: string | null, end: string | null): ExportDateRange {
  const startDate = start ? parseDateOnly(start) : null;
  const endDate = end ? parseDateOnly(end) : null;

  if (!startDate || !endDate) {
    throw new Error("日期必须使用 YYYY-MM-DD 格式。");
  }

  const days = Math.floor((endDate.getTime() - startDate.getTime()) / 86_400_000) + 1;
  if (days < 1) {
    throw new Error("结束日期不能早于开始日期。");
  }
  if (days > 366) {
    throw new Error("导出范围不能超过 366 天。");
  }

  return { start: start!, end: end!, days };
}

function formatDate(value: Date | null, timezone: string) {
  if (!value) {
    return "";
  }
  return new Intl.DateTimeFormat("zh-CN", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  })
    .format(value)
    .replaceAll("/", "-");
}

function formatDateTime(value: Date | null, timezone: string) {
  if (!value) {
    return "";
  }
  return new Intl.DateTimeFormat("zh-CN", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false
  }).format(value);
}

function yesNo(value: boolean) {
  return value ? "是" : "否";
}

function sourceLabel(source: PlanSource) {
  return source === "AI" ? "AI 生成" : "手动添加";
}

function styleWorksheet(worksheet: ExcelJS.Worksheet) {
  worksheet.views = [{ state: "frozen", ySplit: 1 }];
  worksheet.autoFilter = {
    from: { row: 1, column: 1 },
    to: { row: 1, column: worksheet.columnCount }
  };
  worksheet.getRow(1).height = 24;
  worksheet.getRow(1).eachCell((cell) => {
    cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0F172A" } };
    cell.alignment = { vertical: "middle" };
  });
  worksheet.eachRow((row, rowNumber) => {
    if (rowNumber > 1) {
      row.alignment = { vertical: "top", wrapText: true };
    }
  });
}

function addEmptyHint(worksheet: ExcelJS.Worksheet) {
  if (worksheet.rowCount === 1) {
    worksheet.addRow(["所选时间段暂无数据"]);
  }
}

export async function generateProjectDataWorkbook(
  userId: string,
  timezone: string,
  range: ExportDateRange
): Promise<ProjectExportResult> {
  const plans = await prisma.dailyPlan.findMany({
    where: {
      userId,
      date: {
        gte: range.start,
        lte: range.end
      }
    },
    include: {
      items: {
        include: {
          task: {
            include: {
              project: true
            }
          }
        },
        orderBy: [{ startTime: "asc" }, { sortOrder: "asc" }]
      }
    },
    orderBy: { date: "asc" }
  });

  const projects = new Map<string, (typeof plans)[number]["items"][number]["task"]["project"]>();
  const tasks = new Map<string, (typeof plans)[number]["items"][number]["task"]>();

  for (const plan of plans) {
    for (const item of plan.items) {
      projects.set(item.task.project.id, item.task.project);
      tasks.set(item.task.id, item.task);
    }
  }

  const workbook = new ExcelJS.Workbook();
  workbook.creator = "PlanOS";
  workbook.created = new Date();
  workbook.properties.date1904 = false;

  const projectSheet = workbook.addWorksheet("项目概览");
  projectSheet.columns = [
    { header: "项目名称", key: "name", width: 28 },
    { header: "项目类型", key: "type", width: 12 },
    { header: "当前状态", key: "status", width: 12 },
    { header: "优先级", key: "priority", width: 10 },
    { header: "当前进度", key: "progress", width: 12 },
    { header: "截止日期", key: "deadline", width: 14 },
    { header: "当前阶段", key: "currentStage", width: 20 },
    { header: "阶段计划", key: "stagePlan", width: 32 },
    { header: "风险", key: "risk", width: 28 },
    { header: "描述", key: "description", width: 40 }
  ];
  [...projects.values()]
    .sort((a, b) => a.type.localeCompare(b.type) || a.name.localeCompare(b.name, "zh-CN"))
    .forEach((project) => {
      projectSheet.addRow({
        name: project.name,
        type: projectTypeLabel[project.type as ProjectType],
        status: projectStatusLabel[project.status as ProjectStatus],
        priority: project.priority as TaskPriority,
        progress: `${project.progress}%`,
        deadline: formatDate(project.deadline, timezone),
        currentStage: project.currentStage ?? "",
        stagePlan: project.stagePlan ?? "",
        risk: project.risk ?? "",
        description: project.description ?? ""
      });
    });
  addEmptyHint(projectSheet);
  styleWorksheet(projectSheet);

  const taskSheet = workbook.addWorksheet("任务明细");
  taskSheet.columns = [
    { header: "任务名称", key: "name", width: 34 },
    { header: "所属项目", key: "project", width: 28 },
    { header: "任务类型", key: "type", width: 12 },
    { header: "优先级", key: "priority", width: 10 },
    { header: "当前状态", key: "status", width: 12 },
    { header: "预计分钟", key: "estimatedMinutes", width: 12 },
    { header: "截止日期", key: "dueDate", width: 14 },
    { header: "描述", key: "description", width: 40 }
  ];
  [...tasks.values()]
    .sort((a, b) => a.project.name.localeCompare(b.project.name, "zh-CN") || a.title.localeCompare(b.title, "zh-CN"))
    .forEach((task) => {
      taskSheet.addRow({
        name: task.title,
        project: task.project.name,
        type: projectTypeLabel[task.project.type as ProjectType],
        priority: task.priority as TaskPriority,
        status: taskStatusLabel[task.status as TaskStatus],
        estimatedMinutes: task.estimatedMinutes,
        dueDate: formatDate(task.dueDate, timezone),
        description: task.description ?? ""
      });
    });
  addEmptyHint(taskSheet);
  styleWorksheet(taskSheet);

  const executionSheet = workbook.addWorksheet("每日执行");
  executionSheet.columns = [
    { header: "日期", key: "date", width: 14 },
    { header: "开始时间", key: "startTime", width: 12 },
    { header: "结束时间", key: "endTime", width: 12 },
    { header: "任务名称", key: "task", width: 34 },
    { header: "所属项目", key: "project", width: 28 },
    { header: "项目类型", key: "type", width: 12 },
    { header: "优先级", key: "priority", width: 10 },
    { header: "预计分钟", key: "estimatedMinutes", width: 12 },
    { header: "实际分钟", key: "actualMinutes", width: 12 },
    { header: "执行状态", key: "reviewStatus", width: 12 },
    { header: "任务当前状态", key: "taskStatus", width: 14 },
    { header: "来源", key: "source", width: 12 },
    { header: "计划备注", key: "note", width: 32 },
    { header: "完成说明", key: "completionNote", width: 36 },
    { header: "新情况", key: "newSituation", width: 36 }
  ];
  for (const plan of plans) {
    for (const item of plan.items) {
      executionSheet.addRow({
        date: plan.date,
        startTime: item.startTime,
        endTime: item.endTime,
        task: item.task.title,
        project: item.task.project.name,
        type: projectTypeLabel[item.task.project.type as ProjectType],
        priority: item.task.priority as TaskPriority,
        estimatedMinutes: item.task.estimatedMinutes,
        actualMinutes: item.actualMinutes ?? "",
        reviewStatus: item.reviewStatus ? taskStatusLabel[item.reviewStatus as TaskStatus] : "未回顾",
        taskStatus: taskStatusLabel[item.task.status as TaskStatus],
        source: sourceLabel(item.source),
        note: item.note ?? "",
        completionNote: item.completionNote ?? "",
        newSituation: item.newSituation ?? ""
      });
    }
  }
  addEmptyHint(executionSheet);
  styleWorksheet(executionSheet);

  const reviewSheet = workbook.addWorksheet("每日回顾");
  reviewSheet.columns = [
    { header: "日期", key: "date", width: 14 },
    { header: "计划状态", key: "status", width: 12 },
    { header: "已回顾", key: "reviewed", width: 10 },
    { header: "工作总结", key: "workSummary", width: 42 },
    { header: "学习总结", key: "studySummary", width: 42 },
    { header: "新情况", key: "newSituation", width: 42 },
    { header: "整体总结", key: "summary", width: 42 },
    { header: "明日建议", key: "tomorrowSuggestion", width: 42 },
    { header: "回顾时间", key: "reviewedAt", width: 22 }
  ];
  const reviewPlans = plans.filter(
    (plan) =>
      plan.reviewedAt ||
      plan.reviewNotes ||
      plan.reviewNewSituation ||
      plan.reviewSummary ||
      plan.workReviewSummary ||
      plan.studyReviewSummary ||
      plan.tomorrowSuggestion
  );
  reviewPlans.forEach((plan) => {
      reviewSheet.addRow({
        date: plan.date,
        status: dailyPlanStatusLabel[plan.status as DailyPlanStatus],
        reviewed: yesNo(Boolean(plan.reviewedAt)),
        workSummary: plan.workReviewSummary ?? "",
        studySummary: plan.studyReviewSummary ?? "",
        newSituation: plan.reviewNewSituation ?? "",
        summary: plan.reviewSummary ?? plan.reviewNotes ?? "",
        tomorrowSuggestion: plan.tomorrowSuggestion ?? "",
        reviewedAt: formatDateTime(plan.reviewedAt, timezone)
      });
  });
  addEmptyHint(reviewSheet);
  styleWorksheet(reviewSheet);

  const arrayBuffer = await workbook.xlsx.writeBuffer();
  return {
    buffer: Buffer.from(arrayBuffer),
    counts: {
      projects: projects.size,
      tasks: tasks.size,
      executions: plans.reduce((total, plan) => total + plan.items.length, 0),
      reviews: reviewPlans.length
    }
  };
}
