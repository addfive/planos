import type { DailyPlanStatus, ProjectStatus, ProjectType, TaskPriority, TaskStatus, TaskType } from "@prisma/client";

export const projectTypeLabel: Record<ProjectType, string> = {
  WORK: "工作项目",
  STUDY: "学习项目"
};

export const projectStatusLabel: Record<ProjectStatus, string> = {
  ACTIVE: "进行中",
  PAUSED: "暂停",
  COMPLETED: "已完成"
};

export const taskTypeLabel: Record<TaskType, string> = {
  WORK: "工作",
  STUDY: "学习"
};

export const taskStatusLabel: Record<TaskStatus, string> = {
  TODO: "未开始",
  DOING: "进行中",
  DONE: "已完成",
  DEFERRED: "延期"
};

export const dailyPlanStatusLabel: Record<DailyPlanStatus, string> = {
  DRAFT: "草稿",
  PUBLISHED: "已发布",
  REVIEWED: "已回顾"
};

export const priorityClassName: Record<TaskPriority, string> = {
  P0: "border-red-200 bg-red-50 text-red-700",
  P1: "border-amber-200 bg-amber-50 text-amber-700",
  P2: "border-blue-200 bg-blue-50 text-blue-700",
  P3: "border-slate-200 bg-slate-50 text-slate-600"
};
