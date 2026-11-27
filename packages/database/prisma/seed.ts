import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding database...");

  const org = await prisma.organization.upsert({
    where: { slug: "testpilot-demo" },
    update: {},
    create: {
      name: "TestPilot Demo",
      slug: "testpilot-demo",
      description: "Demo organization for TestPilot Cloud",
    },
  });

  // Argon2id hash of "Password123!" — will be regenerated on first real run
  const demoPasswordHash =
    "$argon2id$v=19$m=65536,t=3,p=4$c2VlZHNhbHQxMjM0NTY$placeholder";

  const user = await prisma.user.upsert({
    where: { email: "demo@testpilot.dev" },
    update: {},
    create: {
      email: "demo@testpilot.dev",
      passwordHash: demoPasswordHash,
      firstName: "Demo",
      lastName: "User",
      isVerified: true,
    },
  });

  await prisma.organizationMember.upsert({
    where: {
      organizationId_userId: {
        organizationId: org.id,
        userId: user.id,
      },
    },
    update: {},
    create: {
      organizationId: org.id,
      userId: user.id,
      role: "ORG_ADMIN",
    },
  });

  const now = new Date();
  const periodEnd = new Date(now);
  periodEnd.setFullYear(periodEnd.getFullYear() + 1);

  await prisma.subscription.upsert({
    where: { organizationId: org.id },
    update: {},
    create: {
      organizationId: org.id,
      plan: "PROFESSIONAL",
      maxProjects: 10,
      maxExecutions: 1000,
      maxConcurrency: 3,
      maxMembers: 10,
      periodStart: now,
      periodEnd,
    },
  });

  const project = await prisma.project.upsert({
    where: { projectCode: "TPC-PROJ-0001" },
    update: {},
    create: {
      organizationId: org.id,
      name: "E-Commerce Platform",
      slug: "e-commerce-platform",
      projectCode: "TPC-PROJ-0001",
      description: "End-to-end testing for the e-commerce web application",
    },
  });

  await prisma.projectMember.upsert({
    where: {
      projectId_userId: {
        projectId: project.id,
        userId: user.id,
      },
    },
    update: {},
    create: {
      projectId: project.id,
      userId: user.id,
      role: "PROJECT_ADMIN",
    },
  });

  const envConfigs = [
    { name: "Development", type: "DEVELOPMENT", baseUrl: "http://localhost:3000", isDefault: true },
    { name: "QA", type: "QA", baseUrl: "https://qa.example.com", isDefault: false },
    { name: "Staging", type: "STAGING", baseUrl: "https://staging.example.com", isDefault: false },
    { name: "Production", type: "PRODUCTION", baseUrl: "https://www.example.com", isDefault: false },
  ];

  for (const env of envConfigs) {
    await prisma.environment.upsert({
      where: {
        projectId_name: {
          projectId: project.id,
          name: env.name,
        },
      },
      update: {},
      create: {
        projectId: project.id,
        ...env,
      },
    });
  }

  console.log("Seed complete.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
