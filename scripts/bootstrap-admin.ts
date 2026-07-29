import { randomBytes } from "node:crypto";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { normalizeEmail } from "@/lib/invitations";

function createTemporaryPassword() {
  return `P!${randomBytes(15).toString("base64url")}`;
}

async function main() {
  const email = normalizeEmail(process.env.BOOTSTRAP_ADMIN_EMAIL || "");
  const name = process.env.BOOTSTRAP_ADMIN_NAME?.trim() || "PlanOS 管理员";
  const configuredPassword = process.env.BOOTSTRAP_ADMIN_PASSWORD;

  if (!email) {
    throw new Error("BOOTSTRAP_ADMIN_EMAIL is required.");
  }

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    if (existing.role !== "admin") {
      await prisma.user.update({
        where: { id: existing.id },
        data: { role: "admin" }
      });
    }
    console.log(`Admin already exists: ${existing.id} (${email})`);
    return;
  }

  const password = configuredPassword || createTemporaryPassword();
  if (password.length < 10) {
    throw new Error("BOOTSTRAP_ADMIN_PASSWORD must contain at least 10 characters.");
  }

  const result = await auth.api.createUser({
    body: {
      email,
      password,
      name,
      role: "admin",
      data: {
        timezone: process.env.BOOTSTRAP_ADMIN_TIMEZONE?.trim() || "Asia/Shanghai",
        mustChangePassword: true
      }
    }
  });

  await prisma.user.update({
    where: { id: result.user.id },
    data: {
      role: "admin",
      mustChangePassword: true
    }
  });

  console.log(`Created administrator: ${result.user.id} (${email})`);
  console.log(`Temporary password (shown once): ${password}`);
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (error) => {
    console.error(error instanceof Error ? error.message : error);
    await prisma.$disconnect();
    process.exit(1);
  });
