import { Router, Request, Response } from "express";
import { prisma } from "@testpilot/database";
import { authenticate } from "../middleware/auth.js";
import { AppError } from "../middleware/error.js";
import {
  compareScreenshots,
  setBaseline,
  getScreenshotBuffer,
  getDiffBuffer,
} from "../services/visualCompare.js";

const router: ReturnType<typeof Router> = Router();
router.use(authenticate);

router.get("/screenshots", async (req: Request, res: Response) => {
  const membership = await prisma.organizationMember.findFirst({
    where: { userId: req.user!.userId },
  });
  if (!membership) throw new AppError(403, "No organization membership");

  const projectId = req.query.projectId as string;
  const browser = req.query.browser as string;
  const baselineOnly = req.query.baseline === "true";

  const where: any = { project: { organizationId: membership.organizationId } };
  if (projectId) where.projectId = projectId;
  if (browser) where.browser = browser;
  if (baselineOnly) where.isBaseline = true;

  const screenshots = await prisma.screenshot.findMany({
    where,
    include: {
      project: { select: { name: true, projectCode: true } },
      testResult: { select: { title: true, status: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  res.json({ success: true, data: screenshots });
});

router.get("/screenshots/:id/image", async (req: Request, res: Response) => {
  try {
    const id = req.params.id as string;
    const { buffer, mimeType } = await getScreenshotBuffer(id);
    res.setHeader("Content-Type", mimeType);
    res.setHeader("Cache-Control", "public, max-age=86400");
    res.send(buffer);
  } catch {
    throw new AppError(404, "Screenshot not found");
  }
});

router.post("/screenshots/:id/baseline", async (req: Request, res: Response) => {
  try {
    const id = req.params.id as string;
    const screenshot = await setBaseline(id);
    res.json({ success: true, data: screenshot });
  } catch {
    throw new AppError(404, "Screenshot not found");
  }
});

router.post("/compare", async (req: Request, res: Response) => {
  const { baselineId, currentId, threshold } = req.body;

  if (!baselineId || !currentId) {
    throw new AppError(400, "baselineId and currentId are required");
  }

  try {
    const comparison = await compareScreenshots(baselineId, currentId, threshold);
    res.json({ success: true, data: comparison });
  } catch (err: any) {
    throw new AppError(400, err.message);
  }
});

router.get("/comparisons", async (req: Request, res: Response) => {
  const membership = await prisma.organizationMember.findFirst({
    where: { userId: req.user!.userId },
  });
  if (!membership) throw new AppError(403, "No organization membership");

  const status = req.query.status as string;
  const where: any = {
    baseline: { project: { organizationId: membership.organizationId } },
  };
  if (status) where.status = status;

  const comparisons = await prisma.visualComparison.findMany({
    where,
    include: {
      baseline: {
        select: { id: true, filename: true, url: true, browser: true, width: true, height: true, project: { select: { name: true, projectCode: true } } },
      },
      current: {
        select: { id: true, filename: true, url: true, browser: true, width: true, height: true },
      },
    },
    orderBy: { createdAt: "desc" },
    take: 50,
  });

  res.json({ success: true, data: comparisons });
});

router.get("/comparisons/:id/diff", async (req: Request, res: Response) => {
  try {
    const id = req.params.id as string;
    const { buffer, mimeType } = await getDiffBuffer(id);
    res.setHeader("Content-Type", mimeType);
    res.setHeader("Cache-Control", "public, max-age=86400");
    res.send(buffer);
  } catch {
    throw new AppError(404, "Diff image not found");
  }
});

router.post("/comparisons/:id/review", async (req: Request, res: Response) => {
  const { status } = req.body;
  if (!["approved", "rejected"].includes(status)) {
    throw new AppError(400, "Status must be 'approved' or 'rejected'");
  }

  const comparison = await prisma.visualComparison.update({
    where: { id: req.params.id as string },
    data: { status, reviewedAt: new Date() },
  });

  if (status === "approved") {
    await setBaseline(comparison.currentId);
  }

  res.json({ success: true, data: comparison });
});

export default router;
