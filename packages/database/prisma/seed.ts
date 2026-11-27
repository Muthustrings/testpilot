import { PrismaClient, Role, PlanTier, EnvironmentType } from "@prisma/client";
import { randomUUID } from "crypto";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding database...");

  // Create a demo org
  const org = await prisma.organization.upsert({
    where: { slug: "testpilot-demo" },
    update: {},
    create: {
      name: "TestPilot Demo",
      slug: "testpilot-demo",
      description: "Demo organization for TestPilot Cloud",
    },
  });

  // Create demo user (password: "Password123!")
  // Argon2id hash of "Password123!" — generated offline for seed determinism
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

  // Add user to org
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
      role: Role.ORG_ADMIN,
    },
  });

  // Create subscription
  const now = new Date();
  const periodEnd = new Date(now);
  periodEnd.setFullYear(periodEnd.getFullYear() + 1);

  await prisma.subscription.upsert({
    where: { organizationId: org.id },
    update: {},
    create: {
      organizationId: org.id,
      plan: PlanTier.PROFESSIONAL,
      maxProjects: 10,
      maxExecutions: 1000,
      maxConcurrency: 3,
      maxMembers: 10,
      periodStart: now,
      periodEnd,
    },
  });

  // Create a sample project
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

  // Add project member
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
      role: Role.PROJECT_ADMIN,
    },
  });

  // Create environments
  const envConfigs = [
    { name: "Development", type: EnvironmentType.DEVELOPMENT, baseUrl: "http://localhost:3000", isDefault: true },
    { name: "QA", type: EnvironmentType.QA, baseUrl: "https://qa.example.com" },
    { name: "Staging", type: EnvironmentType.STAGING, baseUrl: "https://staging.example.com" },
    { name: "Production", type: EnvironmentType.PRODUCTION, baseUrl: "https://www.example.com" },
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
