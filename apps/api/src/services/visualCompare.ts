import { prisma } from "@testpilot/database";
import fs from "fs/promises";
import path from "path";
import { PNG } from "pngjs";
import pixelmatch from "pixelmatch";
import { env } from "../config/env.js";

const SCREENSHOTS_DIR = path.join(env.STORAGE_PATH, "screenshots");

export async function ensureScreenshotsDir() {
  await fs.mkdir(SCREENSHOTS_DIR, { recursive: true });
}

export async function saveScreenshot(
  projectId: string,
  buffer: Buffer,
  options: {
    testResultId?: string;
    browserSessionId?: string;
    browser?: string;
    url?: string;
    filename: string;
    width?: number;
    height?: number;
  },
) {
  await ensureScreenshotsDir();

  const subDir = path.join(SCREENSHOTS_DIR, projectId);
  await fs.mkdir(subDir, { recursive: true });

  const storagePath = path.join(subDir, options.filename);
  await fs.writeFile(storagePath, buffer);

  const screenshot = await prisma.screenshot.create({
    data: {
      projectId,
      testResultId: options.testResultId,
      browserSessionId: options.browserSessionId,
      filename: options.filename,
      storagePath,
      mimeType: "image/png",
      width: options.width,
      height: options.height,
      fileSize: buffer.length,
      browser: options.browser,
      url: options.url,
      isBaseline: false,
    },
  });

  return screenshot;
}

export async function compareScreenshots(
  baselineId: string,
  currentId: string,
  threshold = 0.1,
) {
  const baseline = await prisma.screenshot.findUnique({ where: { id: baselineId } });
  const current = await prisma.screenshot.findUnique({ where: { id: currentId } });

  if (!baseline || !current) throw new Error("Screenshot not found");

  const baselineBuf = await fs.readFile(baseline.storagePath);
  const currentBuf = await fs.readFile(current.storagePath);

  const baselinePng = PNG.sync.read(baselineBuf);
  const currentPng = PNG.sync.read(currentBuf);

  const width = Math.max(baselinePng.width, currentPng.width);
  const height = Math.max(baselinePng.height, currentPng.height);

  const normalizedBaseline = resizePng(baselinePng, width, height);
  const normalizedCurrent = resizePng(currentPng, width, height);

  const diff = new PNG({ width, height });
  const mismatchedPixels = pixelmatch(
    normalizedBaseline.data,
    normalizedCurrent.data,
    diff.data,
    width,
    height,
    { threshold },
  );

  const totalPixels = width * height;
  const diffPercentage = (mismatchedPixels / totalPixels) * 100;

  const diffFilename = `diff-${baselineId.slice(0, 8)}-${currentId.slice(0, 8)}.png`;
  const diffDir = path.join(SCREENSHOTS_DIR, "diffs");
  await fs.mkdir(diffDir, { recursive: true });
  const diffPath = path.join(diffDir, diffFilename);
  await fs.writeFile(diffPath, PNG.sync.write(diff));

  const comparison = await prisma.visualComparison.create({
    data: {
      baselineId,
      currentId,
      diffImagePath: diffPath,
      diffPercentage: Math.round(diffPercentage * 100) / 100,
      threshold,
      status: diffPercentage <= threshold * 100 ? "passed" : "pending",
    },
  });

  return comparison;
}

function resizePng(png: PNG, targetWidth: number, targetHeight: number): PNG {
  if (png.width === targetWidth && png.height === targetHeight) return png;

  const resized = new PNG({ width: targetWidth, height: targetHeight, fill: true });
  PNG.bitblt(png, resized, 0, 0, Math.min(png.width, targetWidth), Math.min(png.height, targetHeight), 0, 0);
  return resized;
}

export async function setBaseline(screenshotId: string) {
  const screenshot = await prisma.screenshot.findUnique({ where: { id: screenshotId } });
  if (!screenshot) throw new Error("Screenshot not found");

  await prisma.screenshot.updateMany({
    where: {
      projectId: screenshot.projectId,
      url: screenshot.url,
      browser: screenshot.browser,
      isBaseline: true,
    },
    data: { isBaseline: false },
  });

  await prisma.screenshot.update({
    where: { id: screenshotId },
    data: { isBaseline: true },
  });

  return screenshot;
}

export async function getScreenshotBuffer(screenshotId: string): Promise<{ buffer: Buffer; mimeType: string }> {
  const screenshot = await prisma.screenshot.findUnique({ where: { id: screenshotId } });
  if (!screenshot) throw new Error("Screenshot not found");
  const buffer = await fs.readFile(screenshot.storagePath);
  return { buffer, mimeType: screenshot.mimeType };
}

export async function getDiffBuffer(comparisonId: string): Promise<{ buffer: Buffer; mimeType: string }> {
  const comparison = await prisma.visualComparison.findUnique({ where: { id: comparisonId } });
  if (!comparison || !comparison.diffImagePath) throw new Error("Diff not found");
  const buffer = await fs.readFile(comparison.diffImagePath);
  return { buffer, mimeType: "image/png" };
}
