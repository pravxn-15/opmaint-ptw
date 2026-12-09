require("dotenv").config();

const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();

async function main() {
  const users = await prisma.user.findMany({
    where: {
      role: {
        in: ["AREA_OWNER", "SAFETY_OFFICER"],
      },
    },
    select: {
      name: true,
      email: true,
      role: true,
      areaId: true,
      isActive: true,
    },
  });

  console.table(users);
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());