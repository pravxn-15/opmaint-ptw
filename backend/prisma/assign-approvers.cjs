require("dotenv").config();

const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();

async function main() {
  const areaId = "cmww643u30004m4lskrti5fc6";

  const area = await prisma.area.findUnique({
    where: { id: areaId },
  });

  if (!area) {
    throw new Error("Production Area not found");
  }

  for (const email of [
    "owner@opmaint.demo",
    "safety@opmaint.demo",
  ]) {
    await prisma.user.update({
      where: { email },
      data: { areaId },
    });

    console.log(`${email} assigned to ${area.name}`);
  }
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());