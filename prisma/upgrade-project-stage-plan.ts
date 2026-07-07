import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const columns = await prisma.$queryRaw<Array<{ name: string }>>`PRAGMA table_info(Project)`;
  const hasStagePlan = columns.some((column) => column.name === "stagePlan");

  if (!hasStagePlan) {
    await prisma.$executeRawUnsafe("ALTER TABLE Project ADD COLUMN stagePlan TEXT");
    console.log("Added Project.stagePlan");
  } else {
    console.log("Project.stagePlan already exists");
  }
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
