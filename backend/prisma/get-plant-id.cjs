require("dotenv").config();

const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();

async function main() {
  const area = await prisma.area.findUnique({
    where: {
      id: "cmww643u30004m4lskrti5fc6"
    }
  });

  if (!area) {
    console.log("Area not found");
    return;
  }

  console.log("Plant ID:", area.plantId);
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());