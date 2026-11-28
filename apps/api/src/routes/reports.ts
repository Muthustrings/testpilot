import { Router, Request, Response } from "express";
import { prisma } from "@testpilot/database";
import { authenticate } from "../middleware/auth.js";
import { AppError } from "../middleware/error.js";

const router: ReturnType<typeof Router> = Router();
router.use(authenticate);

router.get("/summary", async (req: Request, res: Response) => {
  const membership = await prisma.organizationMember.findFirst({
    where: { userId: req.user!.userId },
  });
  if (!membership) throw new AppError(403, "No organization membership");

  const orgId = membership.organizationId;
  const days = parseInt(req.query.days as string) || 30;
  const since = new Date();
  since.setDate(since.getDate() - days);

  const [totalRuns, passedRuns, failedRuns, avgDuration, totalResults, passedResults] = await Promise.all([
    prisma.testRun.count({ where: { project: { organizationId: orgId }, createdAt: { gte: since } } }),
    prisma.testRun.count({ where: { project: { organizationId: orgId }, createdAt: { gte: since }, status: "PASSED" } }),
    prisma.testRun.count({ where: { project: { organizationId: orgId }, createdAt: { gte: since }, status: "FAILED" } }),
    prisma.testRun.aggregate({
      where: { project: { organizationId: orgId }, createdAt: { gte: since }, durationMs: { not: null } },
      _avg: { durationMs: true },
    }),
    prisma.testResult.count({ where: { testRun: { project: { organizationId: orgId }, createdAt: { gte: since } } } }),
    prisma.testResult.count({ where: { testRun: { project: { organizationId: orgId }, createdAt: { gte: since } }, status: "PASSED" } }),
  ]);

  res.json({
    success: true,
    data: {
      period: { days, since: since.toISOString() },
      totalRuns,
      passedRuns,
      failedRuns,
      cancelledRuns: totalRuns - passedRuns - failedRuns,
      passRate: totalRuns > 0 ? Math.round((passedRuns / totalRuns) * 100) : 0,
      avgDurationMs: Math.round(avgDuration._avg.durationMs || 0),
      totalTests: totalResults,
      testPassRate: totalResults > 0 ? Math.round((passedResults / totalResults) * 100) : 0,
    },
  });
});

router.get("/trends", async (req: Request, res: Response) => {
  const membership = await prisma.organizationMember.findFirst({
    where: { userId: req.user!.userId },
  });
  if (!membership) throw new AppError(403, "No organization membership");

  const days = parseInt(req.query.days as string) || 30;
  const since = new Date();
  since.setDate(since.getDate() - days);

  const runs = await prisma.testRun.findMany({
    where: {
      project: { organizationId: membership.organizationId },
      createdAt: { gte: since },
      status: { in: ["PASSED", "FAILED"] },
    },
    select: {
      status: true,
      createdAt: true,
      passedTests: true,
      failedTests: true,
      totalTests: true,
      durationMs: true,
      browser: true,
    },
    orderBy: { createdAt: "asc" },
  });

  const dailyMap = new Map<string, { date: string; passed: number; failed: number; total: number; avgDuration: number; count: number }>();

  for (const run of runs) {
    const dateKey = run.createdAt.toISOString().split("T")[0];
    const existing = dailyMap.get(dateKey) || { date: dateKey, passed: 0, failed: 0, total: 0, avgDuration: 0, count: 0 };
    if (run.status === "PASSED") existing.passed++;
    if (run.status === "FAILED") existing.failed++;
    existing.total++;
    existing.avgDuration += run.durationMs || 0;
    existing.count++;
    dailyMap.set(dateKey, existing);
  }

  const trends = Array.from(dailyMap.values()).map((d) => ({
    date: d.date,
    passed: d.passed,
    failed: d.failed,
    total: d.total,
    passRate: d.total > 0 ? Math.round((d.passed / d.total) * 100) : 0,
    avgDuration: d.count > 0 ? Math.round(d.avgDuration / d.count) : 0,
  }));

  res.json({ success: true, data: trends });
});

router.get("/suites", async (req: Request, res: Response) => {
  const membership = await prisma.organizationMember.findFirst({
    where: { userId: req.user!.userId },
  });
  if (!membership) throw new AppError(403, "No organization membership");

  const days = parseInt(req.query.days as string) || 30;
  const since = new Date();
  since.setDate(since.getDate() - days);

  const suites = await prisma.testSuite.findMany({
    where: { project: { organizationId: membership.organizationId } },
    include: {
      project: { select: { name: true, projectCode: true } },
      testRuns: {
        where: { createdAt: { gte: since } },
        select: { status: true, passedTests: true, failedTests: true, totalTests: true, durationMs: true },
      },
    },
  });

  const suiteStats = suites.map((suite) => {
    const runs = suite.testRuns;
    const passed = runs.filter((r) => r.status === "PASSED").length;
    const failed = runs.filter((r) => r.status === "FAILED").length;
    const totalTests = runs.reduce((sum, r) => sum + r.totalTests, 0);
    const passedTests = runs.reduce((sum, r) => sum + r.passedTests, 0);
    const avgDuration = runs.length > 0
      ? Math.round(runs.reduce((sum, r) => sum + (r.durationMs || 0), 0) / runs.length)
      : 0;

    return {
      id: suite.id,
      name: suite.name,
      projectName: suite.project.name,
      projectCode: suite.project.projectCode,
      totalRuns: runs.length,
      passedRuns: passed,
      failedRuns: failed,
      passRate: runs.length > 0 ? Math.round((passed / runs.length) * 100) : 0,
      totalTests,
      passedTests,
      avgDurationMs: avgDuration,
    };
  });

  res.json({ success: true, data: suiteStats });
});

router.get("/export/csv", async (req: Request, res: Response) => {
  const membership = await prisma.organizationMember.findFirst({
    where: { userId: req.user!.userId },
  });
  if (!membership) throw new AppError(403, "No organization membership");

  const days = parseInt(req.query.days as string) || 30;
  const since = new Date();
  since.setDate(since.getDate() - days);

  const runs = await prisma.testRun.findMany({
    where: {
      project: { organizationId: membership.organizationId },
      createdAt: { gte: since },
    },
    include: {
      suite: { select: { name: true } },
      project: { select: { name: true, projectCode: true } },
      testResults: { select: { title: true, status: true, durationMs: true, errorMessage: true } },
    },
    orderBy: { createdAt: "desc" },
  });

  const csvHeader = "Run ID,Project,Suite,Browser,Status,Total Tests,Passed,Failed,Skipped,Duration (ms),Date\n";
  const csvRows = runs.map((r) =>
    [
      r.id,
      `"${r.project.name}"`,
      `"${r.suite.name}"`,
      r.browser,
      r.status,
      r.totalTests,
      r.passedTests,
      r.failedTests,
      r.skippedTests,
      r.durationMs || "",
      r.createdAt.toISOString(),
    ].join(","),
  );

  res.setHeader("Content-Type", "text/csv");
  res.setHeader("Content-Disposition", `attachment; filename=testpilot-report-${days}d.csv`);
  res.send(csvHeader + csvRows.join("\n"));
});

export default router;
