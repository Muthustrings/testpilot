import { prisma } from "@testpilot/database";
import { chromium, firefox, webkit, type Browser, type BrowserType } from "playwright";
import path from "path";
import fs from "fs/promises";
import { env } from "../config/env.js";
import { saveScreenshot } from "./visualCompare.js";

const BROWSERS: Record<string, BrowserType> = {
  chromium,
  firefox,
  webkit,
};

interface ExecutionJob {
  runId: string;
  projectId: string;
  suiteId: string;
  browser: string;
  fileContent: string;
  config?: Record<string, unknown>;
}

const MAX_CONCURRENCY = 3;
let runningCount = 0;
const pendingQueue: string[] = [];
const activeJobs = new Map<string, { cancel: () => void }>();

function tryDequeue() {
  while (pendingQueue.length > 0 && runningCount < MAX_CONCURRENCY) {
    const nextId = pendingQueue.shift()!;
    startRun(nextId);
  }
}

async function startRun(runId: string) {
  runningCount++;
  try {
    const run = await prisma.testRun.findUnique({
      where: { id: runId },
      include: { suite: true },
    });

    if (!run || !run.suite.fileContent) {
      await prisma.testRun.update({
        where: { id: runId },
        data: { status: "FAILED", errorMessage: "No test content found in suite", completedAt: new Date() },
      });
      return;
    }

    const job: ExecutionJob = {
      runId: run.id,
      projectId: run.projectId,
      suiteId: run.suiteId,
      browser: run.browser,
      fileContent: run.suite.fileContent,
      config: run.config ? JSON.parse(run.config as string) : undefined,
    };

    await executeJob(job);
  } finally {
    runningCount--;
    tryDequeue();
  }
}

export function enqueueRun(runId: string) {
  if (runningCount < MAX_CONCURRENCY) {
    startRun(runId);
  } else {
    pendingQueue.push(runId);
  }
}

async function executeJob(job: ExecutionJob) {
  const { runId, browser: browserName, fileContent } = job;
  let browser: Browser | null = null;
  let cancelled = false;

  activeJobs.set(runId, {
    cancel: () => {
      cancelled = true;
    },
  });

  try {
    await prisma.testRun.update({
      where: { id: runId },
      data: { status: "RUNNING", startedAt: new Date() },
    });

    await addLog(runId, "INFO", `Starting test execution on ${browserName}`);

    const browserType = BROWSERS[browserName] || BROWSERS.chromium;
    browser = await browserType.launch({ headless: true });

    await addLog(runId, "INFO", `Browser ${browserName} launched`);

    const tmpDir = path.join(env.STORAGE_PATH, "runs", runId);
    await fs.mkdir(tmpDir, { recursive: true });

    const testFile = path.join(tmpDir, "test.spec.ts");
    await fs.writeFile(testFile, fileContent, "utf-8");

    if (cancelled) {
      await prisma.testRun.update({
        where: { id: runId },
        data: { status: "CANCELLED", completedAt: new Date() },
      });
      return;
    }

    const results = await runPlaywrightTests(browser, fileContent, runId, job.projectId, browserName);

    if (cancelled) {
      await prisma.testRun.update({
        where: { id: runId },
        data: { status: "CANCELLED", completedAt: new Date() },
      });
      return;
    }

    let passed = 0;
    let failed = 0;
    let skipped = 0;

    for (const result of results) {
      await prisma.testResult.create({
        data: {
          testRunId: runId,
          title: result.title,
          status: result.status,
          durationMs: result.durationMs,
          errorMessage: result.errorMessage,
          errorStack: result.errorStack,
        },
      });

      if (result.status === "PASSED") passed++;
      else if (result.status === "FAILED") failed++;
      else skipped++;
    }

    await prisma.testRun.update({
      where: { id: runId },
      data: {
        status: failed > 0 ? "FAILED" : "PASSED",
        totalTests: results.length,
        passedTests: passed,
        failedTests: failed,
        skippedTests: skipped,
        completedAt: new Date(),
        durationMs: results.reduce((sum, r) => sum + (r.durationMs || 0), 0),
      },
    });

    await addLog(runId, "INFO", `Execution complete: ${passed} passed, ${failed} failed, ${skipped} skipped`);
  } catch (err: any) {
    await prisma.testRun.update({
      where: { id: runId },
      data: {
        status: "FAILED",
        errorMessage: err.message,
        completedAt: new Date(),
      },
    });
    await addLog(runId, "ERROR", `Execution failed: ${err.message}`);
  } finally {
    if (browser) await browser.close().catch(() => {});
    activeJobs.delete(runId);
  }
}

interface TestResultData {
  title: string;
  status: string;
  durationMs: number;
  errorMessage?: string;
  errorStack?: string;
}

async function runPlaywrightTests(
  browser: Browser,
  fileContent: string,
  runId: string,
  projectId: string,
  browserName: string,
): Promise<TestResultData[]> {
  const results: TestResultData[] = [];
  const context = await browser.newContext();
  const page = await context.newPage();

  const testBlocks = parseTestBlocks(fileContent);

  if (testBlocks.length === 0) {
    await addLog(runId, "WARN", "No test blocks found, running as single script");
    const start = Date.now();
    try {
      const fn = new Function("page", "context", "expect", `return (async () => { ${fileContent} })()`);
      await Promise.race([
        fn(page, context, createExpect()),
        new Promise((_, reject) => setTimeout(() => reject(new Error("Test timeout")), env.EXECUTION_TIMEOUT_MS)),
      ]);
      results.push({ title: "Script execution", status: "PASSED", durationMs: Date.now() - start });
    } catch (err: any) {
      results.push({
        title: "Script execution",
        status: "FAILED",
        durationMs: Date.now() - start,
        errorMessage: err.message,
        errorStack: err.stack,
      });
    }
  } else {
    for (const block of testBlocks) {
      await addLog(runId, "INFO", `Running: ${block.title}`);
      const start = Date.now();
      try {
        const fn = new Function("page", "context", "expect", `return (async () => { ${block.body} })()`);
        await Promise.race([
          fn(page, context, createExpect()),
          new Promise((_, reject) =>
            setTimeout(() => reject(new Error("Test timeout")), env.EXECUTION_TIMEOUT_MS),
          ),
        ]);
        const duration = Date.now() - start;
        results.push({ title: block.title, status: "PASSED", durationMs: duration });
        await addLog(runId, "INFO", `✓ ${block.title} (${duration}ms)`);
        try {
          const screenshotBuf = await page.screenshot({ fullPage: true });
          const url = page.url();
          const slug = block.title.replace(/[^a-zA-Z0-9]/g, "-").slice(0, 60);
          await saveScreenshot(projectId, screenshotBuf, {
            browser: browserName,
            url,
            filename: `${runId}-${slug}-pass.png`,
          });
        } catch { /* screenshot capture is best-effort */ }
      } catch (err: any) {
        const failDuration = Date.now() - start;
        results.push({
          title: block.title,
          status: "FAILED",
          durationMs: failDuration,
          errorMessage: err.message,
          errorStack: err.stack,
        });
        await addLog(runId, "ERROR", `✗ ${block.title}: ${err.message}`);
        try {
          const screenshotBuf = await page.screenshot({ fullPage: true });
          const url = page.url();
          const slug = block.title.replace(/[^a-zA-Z0-9]/g, "-").slice(0, 60);
          await saveScreenshot(projectId, screenshotBuf, {
            browser: browserName,
            url,
            filename: `${runId}-${slug}-fail.png`,
          });
        } catch { /* screenshot capture is best-effort */ }
      }
    }
  }

  await context.close();
  return results;
}

interface TestBlock {
  title: string;
  body: string;
}

function parseTestBlocks(content: string): TestBlock[] {
  const blocks: TestBlock[] = [];
  const regex = /test\s*\(\s*['"`](.+?)['"`]\s*,\s*async\s*\(\s*(?:\{[^}]*\}|[^)]*)\s*\)\s*=>\s*\{/g;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(content)) !== null) {
    const title = match[1];
    const bodyStart = match.index + match[0].length;
    let depth = 1;
    let i = bodyStart;
    while (i < content.length && depth > 0) {
      if (content[i] === "{") depth++;
      if (content[i] === "}") depth--;
      i++;
    }
    const body = content.slice(bodyStart, i - 1);
    blocks.push({ title, body });
  }

  return blocks;
}

function createExpect() {
  return function expect(actual: any) {
    return {
      toBe(expected: any) {
        if (actual !== expected) throw new Error(`Expected ${JSON.stringify(expected)} but got ${JSON.stringify(actual)}`);
      },
      toEqual(expected: any) {
        if (JSON.stringify(actual) !== JSON.stringify(expected))
          throw new Error(`Expected ${JSON.stringify(expected)} but got ${JSON.stringify(actual)}`);
      },
      toBeTruthy() {
        if (!actual) throw new Error(`Expected truthy value but got ${JSON.stringify(actual)}`);
      },
      toBeFalsy() {
        if (actual) throw new Error(`Expected falsy value but got ${JSON.stringify(actual)}`);
      },
      toContain(expected: string) {
        if (typeof actual === "string" && !actual.includes(expected))
          throw new Error(`Expected "${actual}" to contain "${expected}"`);
        if (Array.isArray(actual) && !actual.includes(expected))
          throw new Error(`Expected array to contain ${JSON.stringify(expected)}`);
      },
      toBeGreaterThan(expected: number) {
        if (actual <= expected) throw new Error(`Expected ${actual} to be greater than ${expected}`);
      },
      toHaveLength(expected: number) {
        if (actual?.length !== expected) throw new Error(`Expected length ${expected} but got ${actual?.length}`);
      },
      not: {
        toBe(expected: any) {
          if (actual === expected) throw new Error(`Expected value not to be ${JSON.stringify(expected)}`);
        },
        toContain(expected: string) {
          if (typeof actual === "string" && actual.includes(expected))
            throw new Error(`Expected "${actual}" not to contain "${expected}"`);
        },
      },
    };
  };
}

async function addLog(runId: string, level: string, message: string) {
  await prisma.executionLog.create({
    data: { testRunId: runId, level, message },
  });
}

export function cancelRun(runId: string): boolean {
  const job = activeJobs.get(runId);
  if (job) {
    job.cancel();
    return true;
  }
  return false;
}
