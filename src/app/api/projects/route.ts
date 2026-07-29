import { Prisma, TaskPriority, TaskStatus, TaskType } from "@prisma/client";
import { NextResponse } from "next/server";
import { addDaysToDateInput, normalizeScheduleDate, resolveProjectSchedule } from "@/lib/project-dates";
import { normalizeProjectStagePlan } from "@/lib/project-stages";
import { prisma } from "@/lib/prisma";
import { getCurrentBusinessUser, unauthorizedResponse } from "@/lib/auth-session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type PriorityInput = "P0" | "P1" | "P2" | "P3";

type ProjectTaskInput = {
  title?: string;
  priority?: PriorityInput;
  status?: "TODO" | "DOING" | "DONE" | "DEFERRED";
  estimatedMinutes?: number | string;
  dueDate?: string;
  description?: string;
};

type ProjectCreateInput = {
  name?: string;
  type?: "WORK" | "STUDY";
  status?: "ACTIVE" | "PAUSED" | "COMPLETED";
  priority?: PriorityInput;
  progress?: number | string;
  deadline?: string | null;
  description?: string | null;
  currentStage?: string | null;
  stagePlan?: unknown;
  risk?: string | null;
  color?: string;
  scheduleBaseDate?: string;
  userPrompt?: string;
  tasks?: ProjectTaskInput[];
};

function normalizePriority(priority?: PriorityInput) {
  return priority ? TaskPriority[priority] : TaskPriority.P2;
}

function normalizeProgress(progress: unknown) {
  return Math.min(100, Math.max(0, Number(progress ?? 0)));
}

export async function GET() {
  const user = await getCurrentBusinessUser();
  if (!user) return unauthorizedResponse();
  const projects = await prisma.project.findMany({
    where: { userId: user.id },
    include: { tasks: true },
    orderBy: [{ type: "asc" }, { priority: "asc" }, { deadline: "asc" }]
  });
  return NextResponse.json(projects);
}

export async function POST(request: Request) {
  const user = await getCurrentBusinessUser();
  if (!user) return unauthorizedResponse();
  const body = (await request.json()) as ProjectCreateInput;
  const projectType = body.type;
  if (!body.name || !projectType) {
    return NextResponse.json({ error: "Project name and type are required" }, { status: 400 });
  }

  const schedule = resolveProjectSchedule({
    prompt: body.userPrompt,
    description: body.description,
    name: body.name,
    scheduleBaseDate: body.scheduleBaseDate
  });
  const projectDeadlineFallback = addDaysToDateInput(schedule.baseDate, projectType === "STUDY" ? 35 : 21);
  const normalizedDeadline = body.deadline
    ? normalizeScheduleDate(body.deadline, projectDeadlineFallback, schedule.baseDate)
    : projectDeadlineFallback;
  const stagePlan = normalizeProjectStagePlan(body.stagePlan, {
    type: projectType,
    currentStage: body.currentStage,
    progress: body.progress,
    startDate: schedule.baseDate,
    deadline: normalizedDeadline
  });

  const tasks: Prisma.TaskCreateWithoutProjectInput[] = [];
  if (Array.isArray(body.tasks)) {
    for (const task of body.tasks) {
      const title = task.title?.trim();
      if (!title) continue;
      const dueDateFallback = addDaysToDateInput(schedule.baseDate, 2 + tasks.length * 2);

      tasks.push({
        title,
        type: projectType === "STUDY" ? TaskType.STUDY : TaskType.WORK,
        priority: normalizePriority(task.priority),
        status: task.status ? TaskStatus[task.status] : TaskStatus.TODO,
        estimatedMinutes: Number(task.estimatedMinutes ?? 45),
        dueDate: task.dueDate
          ? new Date(normalizeScheduleDate(task.dueDate, dueDateFallback, schedule.baseDate))
          : undefined,
      description: task.description,
      user: {
        connect: { id: user.id }
      }
    });
    }
  }

  const project = await prisma.project.create({
    data: {
      user: {
        connect: { id: user.id }
      },
      name: body.name.trim(),
      type: projectType,
      status: body.status ?? "ACTIVE",
      priority: normalizePriority(body.priority),
      progress: normalizeProgress(body.progress),
      deadline: body.deadline ? new Date(normalizedDeadline) : undefined,
      description: body.description,
      currentStage: body.currentStage,
      stagePlan: JSON.stringify(stagePlan),
      risk: body.risk,
      color: body.color ?? "#2563EB",
      tasks: tasks.length ? { create: tasks } : undefined
    },
    include: { tasks: true }
  });

  return NextResponse.json(project, { status: 201 });
}

export async function PATCH(request: Request) {
  const user = await getCurrentBusinessUser();
  if (!user) return unauthorizedResponse();
  const body = (await request.json()) as ProjectCreateInput & { id?: string };
  if (!body.id) {
    return NextResponse.json({ error: "Project id is required" }, { status: 400 });
  }

  const existingProject = await prisma.project.findUnique({
    where: { id_userId: { id: body.id, userId: user.id } }
  });
  if (!existingProject) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }

  const nextType = body.type ?? existingProject.type;
  const nextDeadline =
    body.deadline === undefined ? existingProject.deadline : body.deadline ? new Date(body.deadline) : null;
  const nextStagePlan =
    body.stagePlan === undefined
      ? undefined
      : JSON.stringify(
          normalizeProjectStagePlan(body.stagePlan, {
            type: nextType,
            currentStage: body.currentStage ?? existingProject.currentStage,
            progress: body.progress ?? existingProject.progress,
            createdAt: existingProject.createdAt,
            deadline: nextDeadline
          })
        );

  const project = await prisma.project.update({
    where: { id_userId: { id: body.id, userId: user.id } },
    data: {
      name: body.name?.trim(),
      type: body.type,
      status: body.status,
      priority: body.priority ? normalizePriority(body.priority) : undefined,
      progress: body.progress === undefined ? undefined : normalizeProgress(body.progress),
      deadline: body.deadline === undefined ? undefined : nextDeadline,
      description: body.description,
      currentStage: body.currentStage,
      stagePlan: nextStagePlan,
      risk: body.risk,
      color: body.color
    },
    include: { tasks: true }
  });

  return NextResponse.json(project);
}

export async function DELETE(request: Request) {
  const user = await getCurrentBusinessUser();
  if (!user) return unauthorizedResponse();
  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Project id is required" }, { status: 400 });
  }

  const deleted = await prisma.project.deleteMany({ where: { id, userId: user.id } });
  if (!deleted.count) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
