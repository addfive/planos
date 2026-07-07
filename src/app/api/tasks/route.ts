import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const tasks = await prisma.task.findMany({
    include: { project: true },
    orderBy: [{ priority: "asc" }, { dueDate: "asc" }]
  });
  return NextResponse.json(tasks);
}

export async function POST(request: Request) {
  const body = await request.json();
  const task = await prisma.task.create({
    data: {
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
  const body = await request.json();
  if (!body.id) {
    return NextResponse.json({ error: "Task id is required" }, { status: 400 });
  }

  const task = await prisma.task.update({
    where: { id: body.id },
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
