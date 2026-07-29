import { prisma } from "@/lib/prisma";

export async function writeAuditLog(input: {
  actorUserId: string;
  targetUserId?: string | null;
  action: string;
  metadata?: Record<string, unknown>;
}) {
  return prisma.auditLog.create({
    data: {
      actorUserId: input.actorUserId,
      targetUserId: input.targetUserId,
      action: input.action,
      metadataJson: input.metadata ? JSON.stringify(input.metadata) : null
    }
  });
}
