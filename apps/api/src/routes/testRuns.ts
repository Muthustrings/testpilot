import { Router, Request, Response } from "express";
import { randomUUID } from "crypto";
import { prisma } from "@testpilot/database";
import { createTestRunSchema } from "@testpilot/shared";
import { authenticate } from "../middleware/auth.js";
import { validate } from "../middleware/validate.js";
import { AppError } from "../middleware/error.js";
import { enqueueRun, cancelRun } from "../services/executor.js";

const router: ReturnType<typeof Router> = Router();
router.use(authenticate);

router.post("/", validate(createTestRunSchema), async (req: Request, res: Response) => {
  const { suiteId, browser, environmentId, config } = req.body;

  const suite = await prisma.testSuite.findUnique({
    where: { id: suiteId },
    include: { project: true },
  });

  if (!suite) {
    throw new AppError(404, "Test suite not found");
  }

  const run = await prisma.testRun.create({
    data: {
      projectId: suite.projectId,
      suiteId,
      browser,
      environmentId,
      status: "PENDING",
      config: config ? JSON.stringify(config) : null,
    },
  });

  enqueueRun(run.id);

  res.status(201).json({ success: true, data: run });
});

router.post("/batch", async (req: Request, res: Response) => {
  const { suiteId, browsers, environmentId, config } = req.body;

  if (!suiteId || !browsers || !Array.isArray(browsers) || browsers.length === 0) {
    throw new AppError(400, "suiteId and browsers[] are required");
  }

  const suite = await prisma.testSuite.findUnique({
    where: { id: suiteId },
    include: { project: true },
  });

  if (!suite) {
    throw new AppError(404, "Test suite not found");
  }

  const batchId = randomUUID();
  const runs = [];

  for (const browser of browsers) {
    const run = await prisma.testRun.create({
      data: {
        projectId: suite.projectId,
        suiteId,
        browser,
        environmentId,
        status: "PENDING",
        config: config ? JSON.stringify(config) : null,
        batchId,
      },
    });
    runs.push(run);
  }

  for (const run of runs) {
    enqueueRun(run.id);
  }

  res.status(201).json({ success: true, data: { batchId, runs } });
});

router.get("/batch/:batchId", async (req: Request, res: Response) => {
  const batchId = req.params.batchId as string;
  const runs = await prisma.testRun.findMany({
    where: { batchId },
    include: {
      suite: { select: { name: true } },
      project: { select: { name: true, projectCode: true } },
      testResults: { orderBy: { createdAt: "asc" } },
      logs: { orderBy: { timestamp: "asc" }, take: 100 },
    },
    orderBy: { browser: "asc" },
  });

  if (runs.length === 0) {
    throw new AppError(404, "Batch not found");
  }

  const allDone = runs.every((r) => ["PASSED", "FAILED", "CANCELLED"].includes(r.status));
  const anyFailed = runs.some((r) => r.status === "FAILED");

  res.json({
    success: true,
    data: {
      batchId,
      status: allDone ? (anyFailed ? "FAILED" : "PASSED") : "RUNNING",
      runs,
    },
  });
});

router.get("/", async (req: Request, res: Response) => {
  const membership = await prisma.organizationMember.findFirst({
    where: { userId: req.user!.userId },
  });

  if (!membership) {
    throw new AppError(403, "No organization membership");
  }

  const page = parseInt(req.query.page as string) || 1;
  const limit = parseInt(req.query.limit as string) || 20;
  const projectId = req.query.projectId as string;
  const browser = req.query.browser as string;
  const status = req.query.status as string;

  const where: any = { project: { organizationId: membership.organizationId } };
  if (projectId) where.projectId = projectId;
  if (browser) where.browser = browser;
  if (status) where.status = status;

  const [runs, total] = await Promise.all([
    prisma.testRun.findMany({
      where,
      include: {
        suite: { select: { name: true } },
        project: { select: { name: true, projectCode: true } },
      },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.testRun.count({ where }),
  ]);

  res.json({
    success: true,
    data: runs,
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  });
});

router.get("/:id", async (req: Request, res: Response) => {
  const id = req.params.id as string;
  const run = await prisma.testRun.findUnique({
    where: { id },
    include: {
      suite: true,
      project: { select: { name: true, projectCode: true } },
      environment: true,
      testResults: { orderBy: { createdAt: "asc" } },
      artifacts: true,
      logs: { orderBy: { timestamp: "asc" }, take: 500 },
    },
  });

  if (!run) {
    throw new AppError(404, "Test run not found");
  }

  res.json({ success: true, data: run });
});

router.post("/:id/cancel", async (req: Request, res: Response) => {
  const id = req.params.id as string;
  const run = await prisma.testRun.findUnique({ where: { id } });
  if (!run) {
    throw new AppError(404, "Test run not found");
  }

  if (!["PENDING", "QUEUED", "RUNNING"].includes(run.status)) {
    throw new AppError(400, "Test run cannot be cancelled in its current state");
  }

  cancelRun(id);

  const updated = await prisma.testRun.update({
    where: { id },
    data: { status: "CANCELLED", completedAt: new Date() },
  });

  res.json({ success: true, data: updated });
});

export default router;
