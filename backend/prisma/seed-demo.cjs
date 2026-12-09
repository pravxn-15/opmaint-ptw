require("dotenv").config();

const { PrismaClient } = require("@prisma/client");
const bcrypt = require("bcryptjs");

const prisma = new PrismaClient();

async function main() {
  const accounts = [
    {
      name: "Demo Admin",
      email: "admin@opmaint.demo",
      password: process.env.ADMIN_PASSWORD,
      role: "ADMIN",
    },
    {
      name: "Demo Area Owner",
      email: "owner@opmaint.demo",
      password: process.env.OWNER_PASSWORD,
      role: "AREA_OWNER",
    },
    {
      name: "Demo Safety Officer",
      email: "safety@opmaint.demo",
      password: process.env.SAFETY_PASSWORD,
      role: "SAFETY_OFFICER",
    },
  ];

  for (const account of accounts) {
    if (!account.password || account.password.length < 8) {
      throw new Error(`Set a password of at least 8 characters for ${account.role}`);
    }

    const passwordHash = await bcrypt.hash(account.password, 12);

    await prisma.user.upsert({
      where: { email: account.email },
      update: {
        name: account.name,
        passwordHash,
        role: account.role,
        isActive: true,
      },
      create: {
        name: account.name,
        email: account.email,
        passwordHash,
        role: account.role,
      },
    });

    console.log(`Created/updated: ${account.email} (${account.role})`);
  }
}

main()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
