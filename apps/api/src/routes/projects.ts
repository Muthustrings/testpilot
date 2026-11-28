import { Router, Request, Response } from "express";
import { prisma } from "@testpilot/database";
import { createProjectSchema, updateProjectSchema } from "@testpilot/shared";
import { authenticate } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import { AppError } from "../middleware/error.js";

const router: ReturnType<typeof Router> = Router();
router.use(authenticate);

function generateProjectCode(): string {
  const num = Math.floor(Math.random() * 9999) + 1;
  return `TPC-PROJ-${num.toString().padStart(4, "0")}`;
}

router.get("/", async (req: Request, res: Response) => {
  const membership = await prisma.organizationMember.findFirst({
    where: { userId: req.user!.userId },
  });

  if (!membership) {
    throw new AppError(403, "No organization membership");
  }

  const page = parseInt(req.query.page as string) || 1;
  const limit = parseInt(req.query.limit as string) || 20;
  const status = req.query.status as string;

  const where: any = { organizationId: membership.organizationId };
  if (status) where.status = status;

  const [projects, total] = await Promise.all([
    prisma.project.findMany({
      where,
      include: {
        _count: { select: { testSuites: true, testRuns: true } },
        environments: { where: { isDefault: true }, take: 1 },
      },
      orderBy: { updatedAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.project.count({ where }),
  ]);

  res.json({
    success: true,
    data: projects,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    },
  });
});

router.post("/", validate(createProjectSchema), async (req: Request, res: Response) => {
  const membership = await prisma.organizationMember.findFirst({
    where: { userId: req.user!.userId },
  });

  if (!membership) {
    throw new AppError(403, "No organization membership");
  }

  const { name, description } = req.body;
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");

  let projectCode: string;
  let attempts = 0;
  do {
    projectCode = generateProjectCode();
    const existing = await prisma.project.findUnique({ where: { projectCode } });
    if (!existing) break;
    attempts++;
  } while (attempts < 10);

  const project = await prisma.$transaction(async (tx) => {
    const proj = await tx.project.create({
      data: {
        organizationId: membership.organizationId,
        name,
        slug,
        description,
        projectCode,
      },
    });

    await tx.projectMember.create({
      data: {
        projectId: proj.id,
        userId: req.user!.userId,
        role: "PROJECT_ADMIN",
      },
    });

    if (req.body.baseUrl) {
      await tx.environment.create({
        data: {
          projectId: proj.id,
          name: "Development",
          type: "DEVELOPMENT",
          baseUrl: req.body.baseUrl,
          isDefault: true,
        },
      });
    }

    return proj;
  });

  res.status(201).json({ success: true, data: project });
});

router.get("/:id", async (req: Request, res: Response) => {
  const id = req.params.id as string;
  const project = await prisma.project.findUnique({
    where: { id },
    include: {
      environments: true,
      members: { include: { user: { select: { id: true, email: true, firstName: true, lastName: true } } } },
      _count: { select: { testSuites: true, testRuns: true, screenshots: true } },
    },
  });

  if (!project) {
    throw new AppError(404, "Project not found");
  }

  res.json({ success: true, data: project });
});

router.put("/:id", validate(updateProjectSchema), async (req: Request, res: Response) => {
  const id = req.params.id as string;
  const project = await prisma.project.findUnique({ where: { id } });
  if (!project) {
    throw new AppError(404, "Project not found");
  }

  const updated = await prisma.project.update({
    where: { id },
    data: req.body,
  });

  res.json({ success: true, data: updated });
});

router.delete("/:id", async (req: Request, res: Response) => {
  const id = req.params.id as string;
  const project = await prisma.project.findUnique({ where: { id } });
  if (!project) {
    throw new AppError(404, "Project not found");
  }

  await prisma.project.update({
    where: { id },
    data: { status: "DELETED" },
  });

  res.json({ success: true, message: "Project deleted" });
});

export default router;
