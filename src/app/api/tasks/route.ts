import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentBusinessUser, unauthorizedResponse } from "@/lib/auth-session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getCurrentBusinessUser();
  if (!user) return unauthorizedResponse();
  const tasks = await prisma.task.findMany({
    where: { userId: user.id },
    include: { project: true },
    orderBy: [{ priority: "asc" }, { dueDate: "asc" }]
  });
  return NextResponse.json(tasks);
}

export async function POST(request: Request) {
  const user = await getCurrentBusinessUser();
  if (!user) return unauthorizedResponse();
  const body = await request.json();
  const project = await prisma.project.findFirst({
    where: { id: body.projectId, userId: user.id },
    select: { id: true }
  });
  if (!project) {
    return NextResponse.json({ error: "Project not found" }, { status: 404 });
  }

  const task = await prisma.task.create({
    data: {
      userId: user.id,
      projectId: body.projectId,
      title: body.title,
      type: body.type,
      priority: body.priority ?? "P2",
      status: body.status ?? "TODO",
      estimatedMinutes: Number(body.estimatedMinutes ?? 30),
      dueDate: body.dueDate ? new Date(body.dueDate) : undefined,
      description: body.description
    },
    include: { project: true }
  });
  return NextResponse.json(task, { status: 201 });
}

export async function PATCH(request: Request) {
  const user = await getCurrentBusinessUser();
  if (!user) return unauthorizedResponse();
  const body = await request.json();
  if (!body.id) {
    return NextResponse.json({ error: "Task id is required" }, { status: 400 });
  }

  const existingTask = await prisma.task.findUnique({
    where: { id_userId: { id: body.id, userId: user.id } },
    select: { id: true }
  });
  if (!existingTask) {
    return NextResponse.json({ error: "Task not found" }, { status: 404 });
  }

  if (body.projectId) {
    const project = await prisma.project.findFirst({
      where: { id: body.projectId, userId: user.id },
      select: { id: true }
    });
    if (!project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }
  }

  const task = await prisma.task.update({
    where: { id_userId: { id: body.id, userId: user.id } },
    data: {
      projectId: body.projectId,
      title: body.title,
      type: body.type,
      priority: body.priority,
      status: body.status,
      estimatedMinutes:
        body.estimatedMinutes === undefined ? undefined : Number(body.estimatedMinutes),
      dueDate: body.dueDate === undefined ? undefined : body.dueDate ? new Date(body.dueDate) : null,
      description: body.description
    },
    include: { project: true }
  });

  return NextResponse.json(task);
}
