import { Router, Request, Response } from "express";
import { prisma } from "@testpilot/database";
import { createTestSuiteSchema } from "@testpilot/shared";
import { authenticate } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import { AppError } from "../middleware/error.js";
import { generateCodeFromSteps, type TestStep } from "../services/codeGenerator.js";

const router: ReturnType<typeof Router> = Router();
router.use(authenticate);

router.get("/suites", async (req: Request, res: Response) => {
  const membership = await prisma.organizationMember.findFirst({
    where: { userId: req.user!.userId },
  });

  if (!membership) {
    throw new AppError(403, "No organization membership");
  }

  const suites = await prisma.testSuite.findMany({
    where: { project: { organizationId: membership.organizationId } },
    include: {
      project: { select: { id: true, name: true, projectCode: true } },
      _count: { select: { testCases: true, testRuns: true } },
    },
    orderBy: { updatedAt: "desc" },
  });

  res.json({ success: true, data: suites });
});

router.get("/projects/:projectId/suites", async (req: Request, res: Response) => {
  const projectId = req.params.projectId as string;
  const suites = await prisma.testSuite.findMany({
    where: { projectId },
    include: {
      _count: { select: { testCases: true, testRuns: true } },
    },
    orderBy: { updatedAt: "desc" },
  });

  res.json({ success: true, data: suites });
});

router.post("/projects/:projectId/suites", validate(createTestSuiteSchema), async (req: Request, res: Response) => {
  const projectId = req.params.projectId as string;
  const project = await prisma.project.findUnique({ where: { id: projectId } });
  if (!project) {
    throw new AppError(404, "Project not found");
  }

  const suite = await prisma.testSuite.create({
    data: {
      projectId,
      name: req.body.name,
      description: req.body.description,
      testMode: req.body.testMode || "code",
      fileContent: req.body.fileContent,
      testSteps: req.body.testSteps ? JSON.stringify(req.body.testSteps) : undefined,
    },
  });

  res.status(201).json({ success: true, data: suite });
});

router.get("/suites/:id", async (req: Request, res: Response) => {
  const id = req.params.id as string;
  const suite = await prisma.testSuite.findUnique({
    where: { id },
    include: {
      testCases: true,
      testRuns: {
        orderBy: { createdAt: "desc" },
        take: 10,
      },
      _count: { select: { testCases: true, testRuns: true } },
    },
  });

  if (!suite) {
    throw new AppError(404, "Test suite not found");
  }

  res.json({ success: true, data: suite });
});

router.put("/suites/:id", async (req: Request, res: Response) => {
  const id = req.params.id as string;
  const suite = await prisma.testSuite.findUnique({ where: { id } });
  if (!suite) {
    throw new AppError(404, "Test suite not found");
  }

  const updated = await prisma.testSuite.update({
    where: { id },
    data: {
      name: req.body.name,
      description: req.body.description,
      testMode: req.body.testMode,
      fileContent: req.body.fileContent,
      testSteps: req.body.testSteps !== undefined ? JSON.stringify(req.body.testSteps) : undefined,
    },
  });

  res.json({ success: true, data: updated });
});

router.post("/suites/generate-code", async (req: Request, res: Response) => {
  const { steps, suiteName } = req.body;
  if (!steps || !Array.isArray(steps)) {
    throw new AppError(400, "steps array is required");
  }
  const code = generateCodeFromSteps(steps as TestStep[], suiteName || "Untitled");
  res.json({ success: true, data: { code } });
});

router.delete("/suites/:id", async (req: Request, res: Response) => {
  const id = req.params.id as string;
  const suite = await prisma.testSuite.findUnique({ where: { id } });
  if (!suite) {
    throw new AppError(404, "Test suite not found");
  }

  await prisma.testSuite.delete({ where: { id } });
  res.json({ success: true, message: "Test suite deleted" });
});

export default router;
