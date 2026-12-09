
require("dotenv").config();

const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

async function main() {
  const area = await prisma.area.findFirst({
    where: { name: "Production Area" },
  });

  if (!area) {
    throw new Error("Production Area not found");
  }

  let equipment = await prisma.equipment.findUnique({
    where: { tag: "BLR-001" },
  });

  if (!equipment) {
    equipment = await prisma.equipment.create({
      data: {
        name: "Boiler 01",
        tag: "BLR-001",
        areaId: area.id,
      },
    });
  }

  console.log("Equipment ready!");
  console.log("Area ID:", area.id);
  console.log("Equipment ID:", equipment.id);
}

main()
  .catch(console.error)
  .finally(async () => {
    await prisma.$disconnect();
  });
