import { Router, Request, Response } from "express";
import argon2 from "argon2";
import { prisma } from "@testpilot/database";
import { registerSchema, loginSchema } from "@testpilot/shared";
import { validate } from "../middleware/validate.js";
import { authenticate, generateToken } from "../middleware/auth.js";
import { AppError } from "../middleware/error.js";

const router: ReturnType<typeof Router> = Router();

router.post("/register", validate(registerSchema), async (req: Request, res: Response) => {
  const { email, password, firstName, lastName, organizationName } = req.body;

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    throw new AppError(409, "Email already registered");
  }

  const passwordHash = await argon2.hash(password, {
    type: argon2.argon2id,
    memoryCost: 65536,
    timeCost: 3,
    parallelism: 4,
  });

  const result = await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        email,
        passwordHash,
        firstName,
        lastName,
        isVerified: true,
      },
    });

    const orgName = organizationName || `${firstName}'s Organization`;
    const slug = orgName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "");

    const org = await tx.organization.create({
      data: {
        name: orgName,
        slug: `${slug}-${Date.now().toString(36)}`,
      },
    });

    await tx.organizationMember.create({
      data: {
        organizationId: org.id,
        userId: user.id,
        role: "ORG_ADMIN",
      },
    });

    const now = new Date();
    const periodEnd = new Date(now);
    periodEnd.setFullYear(periodEnd.getFullYear() + 1);

    await tx.subscription.create({
      data: {
        organizationId: org.id,
        plan: "FREE",
        maxProjects: 3,
        maxExecutions: 100,
        maxConcurrency: 1,
        maxMembers: 3,
        periodStart: now,
        periodEnd,
      },
    });

    return { user, org };
  });

  const token = generateToken({ userId: result.user.id, email: result.user.email });

  res.status(201).json({
    success: true,
    data: {
      token,
      user: {
        id: result.user.id,
        email: result.user.email,
        firstName: result.user.firstName,
        lastName: result.user.lastName,
      },
      organization: {
        id: result.org.id,
        name: result.org.name,
        slug: result.org.slug,
      },
    },
  });
});

router.post("/login", validate(loginSchema), async (req: Request, res: Response) => {
  const { email, password } = req.body;

  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || !user.isActive) {
    throw new AppError(401, "Invalid email or password");
  }

  const valid = await argon2.verify(user.passwordHash, password);
  if (!valid) {
    throw new AppError(401, "Invalid email or password");
  }

  await prisma.user.update({
    where: { id: user.id },
    data: { lastLoginAt: new Date() },
  });

  const token = generateToken({ userId: user.id, email: user.email });

  const membership = await prisma.organizationMember.findFirst({
    where: { userId: user.id },
    include: { organization: true },
  });

  res.json({
    success: true,
    data: {
      token,
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        avatarUrl: user.avatarUrl,
      },
      organization: membership
        ? {
            id: membership.organization.id,
            name: membership.organization.name,
            slug: membership.organization.slug,
          }
        : null,
    },
  });
});

router.post("/logout", authenticate, (_req: Request, res: Response) => {
  res.json({ success: true, message: "Logged out" });
});

router.get("/me", authenticate, async (req: Request, res: Response) => {
  const user = await prisma.user.findUnique({
    where: { id: req.user!.userId },
    select: {
      id: true,
      email: true,
      firstName: true,
      lastName: true,
      avatarUrl: true,
      isVerified: true,
      createdAt: true,
    },
  });

  if (!user) {
    throw new AppError(404, "User not found");
  }

  const membership = await prisma.organizationMember.findFirst({
    where: { userId: user.id },
    include: {
      organization: {
        include: { subscription: true },
      },
    },
  });

  res.json({
    success: true,
    data: {
      ...user,
      organization: membership
        ? {
            id: membership.organization.id,
            name: membership.organization.name,
            slug: membership.organization.slug,
            role: membership.role,
            plan: membership.organization.subscription?.plan || "FREE",
          }
        : null,
    },
  });
});

export default router;
