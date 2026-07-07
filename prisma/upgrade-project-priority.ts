import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const columns = (await prisma.$queryRawUnsafe<Array<{ name: string }>>("PRAGMA table_info(Project)")) ?? [];
  const hasPriority = columns.some((column) => column.name === "priority");

  if (!hasPriority) {
    await prisma.$executeRawUnsafe("ALTER TABLE Project ADD COLUMN priority TEXT NOT NULL DEFAULT 'P2'");
  }
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
