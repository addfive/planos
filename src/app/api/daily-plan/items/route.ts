import { TaskPriority, TaskStatus } from "@prisma/client";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentBusinessUser, unauthorizedResponse } from "@/lib/auth-session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type DailyPlanItemPatchInput = {
  id?: string;
  startTime?: string;
  endTime?: string;
  note?: string | null;
  title?: string;
  priority?: "P0" | "P1" | "P2" | "P3";
  status?: "TODO" | "DOING" | "DONE" | "DEFERRED";
  estimatedMinutes?: number | string;
};

function isTime(value: unknown): value is string {
  return typeof value === "string" && /^\d{2}:\d{2}$/.test(value);
}

function timeToMinutes(value: string) {
  const [hour, minute] = value.split(":").map(Number);
  return hour * 60 + minute;
}

function normalizeEstimatedMinutes(value: unknown) {
  const minutes = Number(value);
  if (!Number.isFinite(minutes)) return undefined;
  return Math.max(5, Math.min(480, Math.round(minutes)));
}

export async function PATCH(request: Request) {
  const user = await getCurrentBusinessUser();
  if (!user) return unauthorizedResponse();
  const body = (await request.json()) as DailyPlanItemPatchInput;
  if (!body.id) {
    return NextResponse.json({ error: "Daily plan item id is required" }, { status: 400 });
  }

  if (body.startTime !== undefined && !isTime(body.startTime)) {
    return NextResponse.json({ error: "Invalid startTime" }, { status: 400 });
  }

  if (body.endTime !== undefined && !isTime(body.endTime)) {
    return NextResponse.json({ error: "Invalid endTime" }, { status: 400 });
  }

  const existing = await prisma.dailyPlanItem.findFirst({
    where: { id: body.id, userId: user.id },
    include: { task: true }
  });

  if (!existing) {
    return NextResponse.json({ error: "Daily plan item not found" }, { status: 404 });
  }

  if (body.title !== undefined && !body.title.trim()) {
    return NextResponse.json({ error: "Task title is required" }, { status: 400 });
  }

  const nextStartTime = body.startTime ?? existing.startTime;
  const nextEndTime = body.endTime ?? existing.endTime;
  if (timeToMinutes(nextEndTime) <= timeToMinutes(nextStartTime)) {
    return NextResponse.json({ error: "End time must be after start time" }, { status: 400 });
  }

  const estimatedMinutes = normalizeEstimatedMinutes(body.estimatedMinutes);

  const updated = await prisma.$transaction(async (tx) => {
    await tx.task.update({
      where: { id_userId: { id: existing.taskId, userId: user.id } },
      data: {
        title: body.title === undefined ? undefined : body.title.trim(),
        priority: body.priority ? TaskPriority[body.priority] : undefined,
        status: body.status ? TaskStatus[body.status] : undefined,
        estimatedMinutes
      }
    });

    await tx.dailyPlanItem.update({
      where: { id: body.id, userId: user.id },
      data: {
        startTime: nextStartTime,
        endTime: nextEndTime,
        note: body.note === undefined ? undefined : body.note
      }
    });

    const planItems = await tx.dailyPlanItem.findMany({
      where: { userId: user.id, dailyPlanId: existing.dailyPlanId },
      orderBy: [{ startTime: "asc" }, { endTime: "asc" }, { createdAt: "asc" }]
    });

    await Promise.all(
      planItems.map((item, index) =>
        tx.dailyPlanItem.update({
          where: { id: item.id, userId: user.id },
          data: { sortOrder: index }
        })
      )
    );

    return tx.dailyPlanItem.findFirst({
      where: { id: body.id, userId: user.id },
      include: {
        task: {
          include: {
            project: true
          }
        }
      }
    });
  });

  return NextResponse.json(updated);
}
