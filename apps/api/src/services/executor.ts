import { prisma } from "@testpilot/database";
import { chromium, firefox, webkit, type Browser, type BrowserType, type Page } from "playwright";
import path from "path";
import fs from "fs/promises";
import os from "os";
import { exec } from "child_process";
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

async function launchHeadedBrowserWindows(runId: string, slowMo: number): Promise<Browser> {
  const port = 9222 + Math.floor(Math.random() * 70);
  const tempProfile = path.join(os.tmpdir(), `tp_chrome_${runId}_${Date.now()}`);
  await fs.mkdir(tempProfile, { recursive: true });

  const cmd = `cmd.exe /c start "" chrome.exe --remote-debugging-port=${port} --no-first-run --no-default-browser-check --start-maximized --disable-infobars --user-data-dir="${tempProfile}"`;
  exec(cmd);

  let connectedBrowser: Browser | null = null;
  for (let i = 0; i < 30; i++) {
    await new Promise((r) => setTimeout(r, 200));
    try {
      connectedBrowser = await chromium.connectOverCDP(`http://localhost:${port}`, {
        slowMo,
      });
      break;
    } catch {
      // wait for Chrome process to attach
    }
  }

  if (!connectedBrowser) {
    throw new Error(`Failed to connect to headed Chrome via CDP on port ${port}`);
  }

  return connectedBrowser;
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

    const userConfig = (job.config || {}) as Record<string, any>;
    // Default to headed (headless: false) for live automation, unless explicitly set to headless: true
    const isHeadless = userConfig.headless === true;
    const slowMo = userConfig.slowMo !== undefined ? userConfig.slowMo : (isHeadless ? 0 : 900);

    await addLog(
      runId,
      "INFO",
      `Launching ${browserName} in ${isHeadless ? "headless" : "HEADED (live visible browser)"} mode${slowMo > 0 ? ` (slowMo: ${slowMo}ms per action)` : ""
      }`,
    );

    const browserType = BROWSERS[browserName] || BROWSERS.chromium;
    const launchOptions: any = {
      headless: isHeadless,
      slowMo,
      args: isHeadless
        ? ["--no-sandbox", "--disable-setuid-sandbox"]
        : [
          "--start-maximized",
          "--no-sandbox",
          "--disable-setuid-sandbox",
          "--disable-infobars",
        ],
    };

    if (browserName === "chromium" && !isHeadless && process.platform === "win32") {
      try {
        browser = await launchHeadedBrowserWindows(runId, slowMo);
        await addLog(runId, "INFO", `Interactive desktop Chrome window opened`);
      } catch (err: any) {
        await addLog(runId, "WARN", `Shell launch fallback: ${err.message}`);
        launchOptions.channel = "chrome";
        try {
          browser = await browserType.launch(launchOptions);
        } catch {
          delete launchOptions.channel;
          browser = await browserType.launch(launchOptions);
        }
      }
    } else {
      if (browserName === "chromium" && !isHeadless) {
        launchOptions.channel = "chrome";
      }
      try {
        browser = await browserType.launch(launchOptions);
      } catch {
        delete launchOptions.channel;
        browser = await browserType.launch(launchOptions);
      }
      await addLog(runId, "INFO", `Browser ${browserName} window opened`);
    }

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

    const results = await runPlaywrightTests(browser, fileContent, runId, job.projectId, browserName, isHeadless);

    if (!isHeadless && !cancelled) {
      await addLog(runId, "INFO", "✓ Execution complete! Keeping browser window open for 5 seconds...");
      await new Promise((r) => setTimeout(r, 5000));
    }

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
    if (browser) await browser.close().catch(() => { });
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

function sanitizeTestScript(code: string): string {
  // Replace page.locator('[x, y]').click() with page.mouse.click(x, y)
  let result = code.replace(
    /await\s+page\.locator\(\s*['"]\[\s*(\d+)\s*,\s*(\d+)\s*\]['"]\s*\)\.click\(\s*\);?/g,
    "await page.mouse.click($1, $2);",
  );
  result = result.replace(
    /page\.locator\(\s*['"]\[\s*(\d+)\s*,\s*(\d+)\s*\]['"]\s*\)\.click\(\s*\)/g,
    "page.mouse.click($1, $2)",
  );
  return result;
}

function wrapPageLocators(page: Page, runId: string, isHeadless: boolean) {
  // Floating banner in headed mode
  const showBanner = async (msg: string) => {
    if (isHeadless) return;
    try {
      await page.evaluate((text) => {
        let b = document.getElementById("__testpilot_step_banner");
        if (!b) {
          b = document.createElement("div");
          b.id = "__testpilot_step_banner";
          b.style.position = "fixed";
          b.style.top = "16px";
          b.style.left = "50%";
          b.style.transform = "translateX(-50%)";
          b.style.zIndex = "2147483647";
          b.style.padding = "10px 22px";
          b.style.backgroundColor = "rgba(15, 23, 42, 0.94)";
          b.style.color = "#38bdf8";
          b.style.fontSize = "14px";
          b.style.fontWeight = "600";
          b.style.fontFamily = "system-ui, -apple-system, sans-serif";
          b.style.borderRadius = "10px";
          b.style.border = "1.5px solid #0284c7";
          b.style.boxShadow = "0 10px 30px rgba(0,0,0,0.5)";
          b.style.pointerEvents = "none";
          b.style.transition = "all 0.2s ease";
          document.body?.appendChild(b);
        }
        b.innerHTML = `<span style="color:#94a3b8;margin-right:8px;">⚡ TestPilot Live:</span> ${text}`;
      }, msg).catch(() => { });
    } catch { }
  };

  // Intercept page.goto
  const origGoto = page.goto.bind(page);
  page.goto = async function (url: string, options?: any) {
    await addLog(runId, "INFO", `Step: Navigate to ${url}`);
    const res = await origGoto(url, options);
    await showBanner(`Navigated to ${url}`);
    return res;
  };

  // Intercept page.locator
  const origLocator = page.locator.bind(page);
  page.locator = function (selector: any, options?: any) {
    if (typeof selector === "string") {
      const coordMatch = selector.match(/^\[\s*(\d+)\s*,\s*(\d+)\s*\]$/);
      if (coordMatch) {
        const x = parseInt(coordMatch[1], 10);
        const y = parseInt(coordMatch[2], 10);
        const dummyLocator: any = {
          click: async () => {
            await addLog(runId, "INFO", `Step: Click at (${x}, ${y})`);
            await showBanner(`Clicking at (${x}, ${y})`);
            await page.mouse.click(x, y);
          },
          fill: async (val: string) => {
            await addLog(runId, "INFO", `Step: Fill "${val}" at (${x}, ${y})`);
            await showBanner(`Typing "${val}"`);
            await page.mouse.click(x, y);
            await page.keyboard.type(val);
          },
          clear: async () => { },
          hover: async () => { await page.mouse.move(x, y); },
          first: () => dummyLocator,
          isVisible: async () => true,
          textContent: async () => "",
        };
        return dummyLocator;
      }
    }

    const loc = origLocator(selector, options);
    const origClick = loc.click.bind(loc);
    loc.click = async function (clickOptions?: any) {
      await addLog(runId, "INFO", `Step: Click ${selector}`);
      await showBanner(`Clicking ${selector}`);
      if (!isHeadless) await loc.highlight().catch(() => { });
      return await origClick(clickOptions);
    };

    const origFill = loc.fill.bind(loc);
    loc.fill = async function (value: string, fillOptions?: any) {
      await addLog(runId, "INFO", `Step: Fill "${value}" into ${selector}`);
      await showBanner(`Typing "${value}" into ${selector}`);
      if (!isHeadless) await loc.highlight().catch(() => { });
      return await origFill(value, fillOptions);
    };

    return loc;
  };

  // Intercept page.mouse.click
  const origMouseClick = page.mouse.click.bind(page.mouse);
  page.mouse.click = async function (x: number, y: number, clickOptions?: any) {
    await addLog(runId, "INFO", `Step: Click at (${x}, ${y})`);
    await showBanner(`Clicking at (${x}, ${y})`);
    return await origMouseClick(x, y, clickOptions);
  };
}

async function runPlaywrightTests(
  browser: Browser,
  fileContent: string,
  runId: string,
  projectId: string,
  browserName: string,
  isHeadless: boolean = false,
): Promise<TestResultData[]> {
  const results: TestResultData[] = [];
  const existingContexts = browser.contexts();
  const context =
    existingContexts.length > 0
      ? existingContexts[0]
      : await browser.newContext(
        isHeadless ? { viewport: { width: 1280, height: 720 } } : { viewport: null },
      );
  const existingPages = context.pages();
  const page = existingPages.length > 0 ? existingPages[0] : await context.newPage();
  if (!isHeadless) {
    await page.bringToFront().catch(() => { });
  }
  wrapPageLocators(page, runId, isHeadless);
  if (!isHeadless) {
    await page.bringToFront().catch(() => { });
  }
  wrapPageLocators(page, runId, isHeadless);

  const testBlocks = parseTestBlocks(fileContent);

  if (testBlocks.length === 0) {
    await addLog(runId, "WARN", "No test blocks found, running as single script");
    const start = Date.now();
    try {
      const sanitized = sanitizeTestScript(fileContent);
      const fn = new Function("page", "context", "expect", `return (async () => { ${sanitized} })()`);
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
        const sanitized = sanitizeTestScript(block.body);
        const fn = new Function("page", "context", "expect", `return (async () => { ${sanitized} })()`);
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
      async toContainText(expected: string) {
        await retryUntil(async () => {
          const text = (await actual.textContent()) ?? "";
          if (!text.includes(expected)) throw new Error(`Expected text to contain "${expected}" but got "${text}"`);
        });
      },
      async toBeVisible() {
        await retryUntil(async () => {
          if (!(await actual.isVisible())) throw new Error("Expected element to be visible");
        });
      },
      async toHaveTitle(expected: RegExp | string) {
        await retryUntil(async () => {
          const title = await actual.title();
          if (!matchesText(title, expected)) throw new Error(`Expected title ${expected} but got "${title}"`);
        });
      },
      async toHaveURL(expected: RegExp | string) {
        await retryUntil(async () => {
          const url = actual.url();
          if (!matchesText(url, expected)) throw new Error(`Expected URL ${expected} but got "${url}"`);
        });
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

async function retryUntil(check: () => Promise<void>, timeoutMs = 5000) {
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    try {
      return await check();
    } catch (err) {
      if (Date.now() >= deadline) throw err;
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
  }
}

function matchesText(value: string, expected: RegExp | string) {
  return expected instanceof RegExp ? expected.test(value) : value.includes(expected);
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
