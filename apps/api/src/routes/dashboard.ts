import { Router, Request, Response } from "express";
import { prisma } from "@testpilot/database";
import { authenticate } from "../middleware/auth.js";
import { AppError } from "../middleware/error.js";

const router: ReturnType<typeof Router> = Router();
router.use(authenticate);

router.get("/overview", async (req: Request, res: Response) => {
  const membership = await prisma.organizationMember.findFirst({
    where: { userId: req.user!.userId },
  });

  if (!membership) {
    throw new AppError(403, "No organization membership");
  }

  const orgId = membership.organizationId;

  const [
    totalProjects,
    totalSuites,
    totalTestCases,
    totalExecutions,
    statusCounts,
    browserCounts,
    recentRuns,
    avgDuration,
  ] = await Promise.all([
    prisma.project.count({ where: { organizationId: orgId, status: "ACTIVE" } }),
    prisma.testSuite.count({ where: { project: { organizationId: orgId } } }),
    prisma.testCase.count({ where: { suite: { project: { organizationId: orgId } } } }),
    prisma.testRun.count({ where: { project: { organizationId: orgId } } }),
    prisma.testResult.groupBy({
      by: ["status"],
      where: { testRun: { project: { organizationId: orgId } } },
      _count: true,
    }),
    prisma.testRun.groupBy({
      by: ["browser"],
      where: { project: { organizationId: orgId } },
      _count: true,
    }),
    prisma.testRun.findMany({
      where: { project: { organizationId: orgId } },
      include: { suite: { select: { name: true } } },
      orderBy: { createdAt: "desc" },
      take: 10,
    }),
    prisma.testRun.aggregate({
      where: { project: { organizationId: orgId }, durationMs: { not: null } },
      _avg: { durationMs: true },
    }),
  ]);

  const statusMap: Record<string, number> = {};
  for (const s of statusCounts) {
    statusMap[s.status] = s._count;
  }

  const browserDistribution: Record<string, number> = {};
  for (const b of browserCounts) {
    browserDistribution[b.browser] = b._count;
  }

  res.json({
    success: true,
    data: {
      totalProjects,
      totalSuites,
      totalTestCases,
      totalExecutions,
      passedTests: statusMap["PASSED"] || 0,
      failedTests: statusMap["FAILED"] || 0,
      skippedTests: statusMap["SKIPPED"] || 0,
      avgDurationMs: Math.round(avgDuration._avg.durationMs || 0),
      browserDistribution,
      recentRuns: recentRuns.map((r) => ({
        id: r.id,
        suiteName: r.suite.name,
        browser: r.browser,
        status: r.status,
        totalTests: r.totalTests,
        passedTests: r.passedTests,
        failedTests: r.failedTests,
        durationMs: r.durationMs,
        createdAt: r.createdAt.toISOString(),
      })),
    },
  });
});

router.get("/execution-trends", async (req: Request, res: Response) => {
  const membership = await prisma.organizationMember.findFirst({
    where: { userId: req.user!.userId },
  });

  if (!membership) {
    throw new AppError(403, "No organization membership");
  }

  const days = parseInt(req.query.days as string) || 30;
  const since = new Date();
  since.setDate(since.getDate() - days);

  const runs = await prisma.testRun.findMany({
    where: {
      project: { organizationId: membership.organizationId },
      createdAt: { gte: since },
    },
    select: {
      status: true,
      createdAt: true,
      passedTests: true,
      failedTests: true,
      skippedTests: true,
    },
    orderBy: { createdAt: "asc" },
  });

  res.json({ success: true, data: runs });
});

router.get("/browser-stats", async (req: Request, res: Response) => {
  const membership = await prisma.organizationMember.findFirst({
    where: { userId: req.user!.userId },
  });

  if (!membership) {
    throw new AppError(403, "No organization membership");
  }

  const stats = await prisma.testRun.groupBy({
    by: ["browser", "status"],
    where: { project: { organizationId: membership.organizationId } },
    _count: true,
    _avg: { durationMs: true },
  });

  res.json({ success: true, data: stats });
});

export default router;
