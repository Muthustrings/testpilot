import { chromium, type Browser, type BrowserContext, type Page } from "playwright";

export interface ElementInfo {
  tagName: string;
  id?: string;
  name?: string;
  type?: string;
  text?: string;
  placeholder?: string;
  ariaLabel?: string;
  testId?: string;
  role?: string;
  className?: string;
  value?: string;
  href?: string;
  isInput: boolean;
  isClickable: boolean;
  bestSelector: string;
  xpath: string;
  locators: {
    type: "testId" | "id" | "name" | "role" | "placeholder" | "text" | "css" | "xpath";
    value: string;
    playwright: string;
  }[];
  boundingBox?: {
    x: number;
    y: number;
    width: number;
    height: number;
  };
}

export interface RecordedStep {
  id: string;
  action: string;
  target?: string;
  value?: string;
  description?: string;
  timestamp: number;
  elementInfo?: Partial<ElementInfo>;
}

export interface RecorderSession {
  id: string;
  browser: Browser;
  context: BrowserContext;
  page: Page;
  targetUrl: string;
  steps: RecordedStep[];
  streaming: boolean;
  streamInterval?: ReturnType<typeof setInterval>;
}

const sessions = new Map<string, RecorderSession>();

export async function createRecorderSession(sessionId: string, targetUrl: string): Promise<RecorderSession> {
  if (sessions.has(sessionId)) {
    throw new Error("Session already exists");
  }

  const browser = await chromium.launch({
    headless: true,
    args: [
      "--no-sandbox",
      "--disable-setuid-sandbox",
      "--disable-dev-shm-usage",
      "--disable-blink-features=AutomationControlled",
    ],
  });

  const context = await browser.newContext({
    viewport: { width: 1280, height: 720 },
    deviceScaleFactor: 1,
    ignoreHTTPSErrors: true,
    locale: "en-US",
    userAgent:
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  });

  const page = await context.newPage();

  // Inject helper scripts into every frame for high-precision element inspection & highlight
  await page.addInitScript(() => {
    (window as any).__testpilot_inspect = true;
  });

  const formattedUrl = targetUrl.startsWith("http://") || targetUrl.startsWith("https://")
    ? targetUrl
    : `https://${targetUrl}`;

  try {
    await page.goto(formattedUrl, { waitUntil: "domcontentloaded", timeout: 25000 });
  } catch (e) {
    await browser.close().catch(() => {});
    throw new Error(`Could not open ${formattedUrl}: ${describeNavError(e)}`);
  }

  const session: RecorderSession = {
    id: sessionId,
    browser,
    context,
    page,
    targetUrl: formattedUrl,
    steps: [
      {
        id: crypto.randomUUID(),
        action: "navigate",
        value: formattedUrl,
        description: `Navigate to ${formattedUrl}`,
        timestamp: Date.now(),
      },
    ],
    streaming: false,
  };

  sessions.set(sessionId, session);
  return session;
}

export async function captureScreenshot(sessionId: string): Promise<Buffer> {
  const session = sessions.get(sessionId);
  if (!session) throw new Error("Session not found");
  return session.page.screenshot({ type: "jpeg", quality: 65 });
}

export async function inspectElementAtPoint(
  sessionId: string,
  x: number,
  y: number,
): Promise<ElementInfo | null> {
  const session = sessions.get(sessionId);
  if (!session) throw new Error("Session not found");

  return await extractElementInfo(session.page, x, y);
}

export async function highlightElement(
  sessionId: string,
  x: number,
  y: number,
): Promise<{ highlighted: boolean; element?: ElementInfo }> {
  const session = sessions.get(sessionId);
  if (!session) throw new Error("Session not found");

  const info = await extractElementInfo(session.page, x, y);
  if (info) {
    await session.page.evaluate(({ x, y }) => {
      const existing = document.getElementById("__testpilot_highlight_overlay");
      if (existing) existing.remove();

      const el = document.elementFromPoint(x, y);
      if (!el) return;

      const rect = el.getBoundingClientRect();
      const overlay = document.createElement("div");
      overlay.id = "__testpilot_highlight_overlay";
      overlay.style.position = "fixed";
      overlay.style.left = `${rect.left}px`;
      overlay.style.top = `${rect.top}px`;
      overlay.style.width = `${rect.width}px`;
      overlay.style.height = `${rect.height}px`;
      overlay.style.border = "2px solid #3b82f6";
      overlay.style.backgroundColor = "rgba(59, 130, 246, 0.2)";
      overlay.style.pointerEvents = "none";
      overlay.style.zIndex = "2147483647";
      overlay.style.transition = "all 0.1s ease";
      document.body.appendChild(overlay);
    }, { x, y }).catch(() => {});
    return { highlighted: true, element: info };
  }
  return { highlighted: false };
}

export async function clearHighlight(sessionId: string): Promise<void> {
  const session = sessions.get(sessionId);
  if (!session) return;
  await session.page.evaluate(() => {
    const el = document.getElementById("__testpilot_highlight_overlay");
    if (el) el.remove();
  }).catch(() => {});
}

export async function performAction(
  sessionId: string,
  action: string,
  payload: {
    x?: number;
    y?: number;
    selector?: string;
    value?: string;
    url?: string;
    key?: string;
    description?: string;
  },
): Promise<RecordedStep | null> {
  const session = sessions.get(sessionId);
  if (!session) throw new Error("Session not found");

  const page = session.page;
  let step: RecordedStep | null = null;
  await clearHighlight(sessionId);

  switch (action) {
    case "click": {
      let elementInfo: ElementInfo | null = null;
      let targetSelector = payload.selector;

      if (payload.x !== undefined && payload.y !== undefined) {
        elementInfo = await extractElementInfo(page, payload.x, payload.y);
        if (!targetSelector && elementInfo) {
          targetSelector = elementInfo.bestSelector;
        }

        // Click directly or via locator
        if (targetSelector) {
          try {
            await page.locator(targetSelector).first().click({ timeout: 2500 });
          } catch {
            await page.mouse.click(payload.x, payload.y);
          }
        } else {
          await page.mouse.click(payload.x, payload.y);
        }

        // If the element was an input/textarea/select, also focus it
        if (elementInfo?.isInput) {
          await page.evaluate(({ x, y }) => {
            const el = document.elementFromPoint(x, y) as HTMLElement | null;
            if (el && typeof el.focus === "function") el.focus();
          }, { x: payload.x, y: payload.y }).catch(() => {});
        }

        const desc = elementInfo?.text
          ? `Click "${elementInfo.text.slice(0, 30)}"`
          : elementInfo?.ariaLabel
            ? `Click [${elementInfo.ariaLabel}]`
            : elementInfo?.placeholder
              ? `Click input "${elementInfo.placeholder}"`
              : `Click ${targetSelector || "element"}`;

        step = {
          id: crypto.randomUUID(),
          action: "click",
          target: targetSelector || (elementInfo?.bestSelector ?? `[${payload.x}, ${payload.y}]`),
          description: desc,
          timestamp: Date.now(),
          elementInfo: elementInfo || undefined,
        };
      } else if (targetSelector) {
        await page.locator(targetSelector).first().click({ timeout: 4000 });
        step = {
          id: crypto.randomUUID(),
          action: "click",
          target: targetSelector,
          description: `Click ${targetSelector}`,
          timestamp: Date.now(),
        };
      }
      break;
    }

    case "type":
    case "fill": {
      const val = payload.value ?? "";
      let targetSelector = payload.selector;
      let elementInfo: ElementInfo | null = null;

      if (!targetSelector) {
        elementInfo = await getActiveElementInfo(page);
        if (elementInfo) targetSelector = elementInfo.bestSelector;
      }

      if (targetSelector) {
        try {
          await page.locator(targetSelector).first().fill(val, { timeout: 3000 });
        } catch {
          await page.keyboard.type(val);
        }
      } else {
        await page.keyboard.type(val);
      }

      const desc = targetSelector
        ? `Fill "${val}" into ${targetSelector}`
        : `Type "${val}"`;

      step = {
        id: crypto.randomUUID(),
        action: "type",
        target: targetSelector || "",
        value: val,
        description: desc,
        timestamp: Date.now(),
        elementInfo: elementInfo || undefined,
      };
      break;
    }

    case "clear": {
      let targetSelector = payload.selector;
      if (!targetSelector) {
        const info = await getActiveElementInfo(page);
        if (info) targetSelector = info.bestSelector;
      }
      if (targetSelector) {
        await page.locator(targetSelector).first().clear({ timeout: 3000 }).catch(() => {});
      }
      step = {
        id: crypto.randomUUID(),
        action: "clear",
        target: targetSelector || "",
        description: `Clear ${targetSelector || "field"}`,
        timestamp: Date.now(),
      };
      break;
    }

    case "navigate": {
      if (payload.url) {
        const formatted = payload.url.startsWith("http://") || payload.url.startsWith("https://")
          ? payload.url
          : `https://${payload.url}`;
        try {
          await page.goto(formatted, { waitUntil: "domcontentloaded", timeout: 25000 });
        } catch (e) {
          throw new Error(`Could not open ${formatted}: ${describeNavError(e)}`);
        }
        step = {
          id: crypto.randomUUID(),
          action: "navigate",
          value: formatted,
          description: `Navigate to ${formatted}`,
          timestamp: Date.now(),
        };
      }
      break;
    }

    case "press_key": {
      const key = payload.key || payload.value || "Enter";
      await page.keyboard.press(key);
      step = {
        id: crypto.randomUUID(),
        action: "press_key",
        value: key,
        description: `Press ${key}`,
        timestamp: Date.now(),
      };
      break;
    }

    case "scroll": {
      const amount = payload.y || 300;
      await page.mouse.wheel(0, amount);
      step = {
        id: crypto.randomUUID(),
        action: "scroll",
        value: String(amount),
        description: `Scroll ${amount > 0 ? "down" : "up"} ${Math.abs(amount)}px`,
        timestamp: Date.now(),
      };
      break;
    }

    case "hover": {
      let elementInfo: ElementInfo | null = null;
      let targetSelector = payload.selector;

      if (payload.x !== undefined && payload.y !== undefined) {
        elementInfo = await extractElementInfo(page, payload.x, payload.y);
        if (elementInfo) targetSelector = elementInfo.bestSelector;
        await page.mouse.move(payload.x, payload.y);
      } else if (targetSelector) {
        await page.locator(targetSelector).first().hover().catch(() => {});
      }

      step = {
        id: crypto.randomUUID(),
        action: "hover",
        target: targetSelector || "",
        description: `Hover over ${targetSelector || "element"}`,
        timestamp: Date.now(),
        elementInfo: elementInfo || undefined,
      };
      break;
    }

    case "select": {
      if (payload.selector && payload.value) {
        await page.locator(payload.selector).first().selectOption(payload.value).catch(() => {});
        step = {
          id: crypto.randomUUID(),
          action: "select",
          target: payload.selector,
          value: payload.value,
          description: `Select option "${payload.value}" in ${payload.selector}`,
          timestamp: Date.now(),
        };
      }
      break;
    }

    case "assert_text": {
      const expectedText = payload.value || "";
      let targetSelector = payload.selector;
      let actualText = "";

      if (targetSelector) {
        actualText = (await page.locator(targetSelector).first().textContent().catch(() => "")) || "";
      } else {
        actualText = (await page.evaluate(() => document.body.innerText).catch(() => "")) || "";
      }

      const passed = actualText.includes(expectedText);
      step = {
        id: crypto.randomUUID(),
        action: "assert_text",
        target: targetSelector || undefined,
        value: expectedText,
        description: `Assert text "${expectedText}" ${passed ? "found" : "expected"}`,
        timestamp: Date.now(),
      };
      break;
    }

    case "assert_visible": {
      const targetSelector = payload.selector || "";
      let visible = false;
      try {
        visible = await page.locator(targetSelector).first().isVisible({ timeout: 2000 });
      } catch {
        visible = false;
      }
      step = {
        id: crypto.randomUUID(),
        action: "assert_visible",
        target: targetSelector,
        description: `Assert "${targetSelector}" is visible (${visible ? "passed" : "pending"})`,
        timestamp: Date.now(),
      };
      break;
    }

    case "assert_title": {
      const expected = payload.value || "";
      const title = (await page.title().catch(() => "")) || "";
      const passed = title.includes(expected);
      step = {
        id: crypto.randomUUID(),
        action: "assert_title",
        value: expected,
        description: `Assert title contains "${expected}" ${passed ? "(pass)" : ""}`,
        timestamp: Date.now(),
      };
      break;
    }

    case "assert_url": {
      const expected = payload.value || "";
      const currentUrl = page.url();
      const passed = currentUrl.includes(expected);
      step = {
        id: crypto.randomUUID(),
        action: "assert_url",
        value: expected,
        description: `Assert URL contains "${expected}" ${passed ? "(pass)" : ""}`,
        timestamp: Date.now(),
      };
      break;
    }

    case "wait": {
      const ms = parseInt(payload.value || "1000", 10);
      await page.waitForTimeout(ms);
      step = {
        id: crypto.randomUUID(),
        action: "wait",
        value: String(ms),
        description: `Wait ${ms}ms`,
        timestamp: Date.now(),
      };
      break;
    }

    case "screenshot": {
      step = {
        id: crypto.randomUUID(),
        action: "screenshot",
        description: "Take full page screenshot",
        timestamp: Date.now(),
      };
      break;
    }
  }

  if (step) {
    session.steps.push(step);
  }

  return step;
}

function describeNavError(e: unknown): string {
  const message = e instanceof Error ? e.message : String(e);
  const code = message.match(/net::ERR_[A-Z_]+/);
  return code ? code[0] : message.split("\n")[0];
}

export function getRecordedSteps(sessionId: string): RecordedStep[] {
  const session = sessions.get(sessionId);
  if (!session) throw new Error("Session not found");
  return session.steps;
}

export async function destroyRecorderSession(sessionId: string): Promise<RecordedStep[]> {
  const session = sessions.get(sessionId);
  if (!session) return [];

  const steps = [...session.steps];

  if (session.streamInterval) {
    clearInterval(session.streamInterval);
  }

  await session.context.close().catch(() => {});
  await session.browser.close().catch(() => {});
  sessions.delete(sessionId);

  return steps;
}

export function getSession(sessionId: string): RecorderSession | undefined {
  return sessions.get(sessionId);
}

/**
 * Robust element locator extractor inspired by Playwright codegen, LambdaTest, and TestSigma.
 * Generates ranked locators: TestID -> ID -> Name -> Role+Accessible Name -> Placeholder -> Text -> Clean CSS -> XPath.
 */
async function extractElementInfo(page: Page, x: number, y: number): Promise<ElementInfo | null> {
  try {
    return await page.evaluate(({ x, y }) => {
      let el = document.elementFromPoint(x, y);
      if (!el) return null;

      // If user clicked inside an icon, svg, path, or span inside a button/input/link, prefer the interactive parent
      const interactiveParent = el.closest('button, a, input, select, textarea, [role="button"], [data-testid], [data-test-id]');
      if (interactiveParent && !["input", "textarea", "select"].includes(el.tagName.toLowerCase())) {
        el = interactiveParent;
      }

      const rect = el.getBoundingClientRect();
      const tagName = el.tagName.toLowerCase();
      const id = el.id ? el.id.trim() : undefined;
      const name = el.getAttribute("name") || undefined;
      const type = el.getAttribute("type") || undefined;
      const role = el.getAttribute("role") || undefined;
      const placeholder = el.getAttribute("placeholder") || undefined;
      const ariaLabel = el.getAttribute("aria-label") || undefined;
      const testId =
        el.getAttribute("data-testid") ||
        el.getAttribute("data-test-id") ||
        el.getAttribute("data-cy") ||
        el.getAttribute("data-qa") ||
        undefined;

      const rawText = el.textContent?.trim() || "";
      const text = rawText.length > 0 && rawText.length <= 40 ? rawText : undefined;

      const isInput = ["input", "textarea", "select"].includes(tagName);
      const isClickable =
        ["a", "button", "select", "input"].includes(tagName) ||
        el.getAttribute("role") === "button" ||
        el.hasAttribute("onclick") ||
        window.getComputedStyle(el).cursor === "pointer";

      // Build ranked locators
      const locators: ElementInfo["locators"] = [];

      // 1. Data Test ID
      if (testId) {
        const attr = el.hasAttribute("data-testid")
          ? "data-testid"
          : el.hasAttribute("data-test-id")
            ? "data-test-id"
            : el.hasAttribute("data-cy")
              ? "data-cy"
              : "data-qa";
        locators.push({
          type: "testId",
          value: `[${attr}="${testId}"]`,
          playwright: `page.getByTestId('${testId}')`,
        });
      }

      // 2. ID (if not dynamically generated hash)
      if (id && !/^[0-9]|^[a-f0-9]{8,}/i.test(id) && !id.includes(":")) {
        locators.push({
          type: "id",
          value: `#${CSS.escape(id)}`,
          playwright: `page.locator('#${CSS.escape(id)}')`,
        });
      }

      // 3. Form Name
      if (name) {
        locators.push({
          type: "name",
          value: `[name="${CSS.escape(name)}"]`,
          playwright: `page.locator('[name="${CSS.escape(name)}"]')`,
        });
      }

      // 4. Role + Accessible Name (Playwright standard)
      const accessibleName = ariaLabel || text;
      if (accessibleName && ["button", "a", "input", "heading"].includes(tagName)) {
        const pwRole = tagName === "a" ? "link" : tagName === "button" ? "button" : role || "generic";
        locators.push({
          type: "role",
          value: `${tagName}[aria-label="${accessibleName}"]`,
          playwright: `page.getByRole('${pwRole}', { name: '${accessibleName.replace(/'/g, "\\'")}' })`,
        });
      }

      // 5. Button type (e.g. button[type="submit"])
      if (tagName === "button" && type) {
        locators.push({
          type: "css",
          value: `button[type="${CSS.escape(type)}"]`,
          playwright: `page.locator('button[type="${CSS.escape(type)}"]')`,
        });
      }

      // 6. Placeholder
      if (placeholder) {
        locators.push({
          type: "placeholder",
          value: `[placeholder="${CSS.escape(placeholder)}"]`,
          playwright: `page.getByPlaceholder('${placeholder.replace(/'/g, "\\'")}')`,
        });
      }

      // 7. Text selector for buttons, links, labels
      if (text && ["button", "a", "span", "label", "p", "h1", "h2", "h3"].includes(tagName)) {
        locators.push({
          type: "text",
          value: `text=${text}`,
          playwright: `page.getByText('${text.replace(/'/g, "\\'")}')`,
        });
      }

      // 8. Class-based CSS selector fallback
      if (el.className && typeof el.className === "string") {
        const cleanClasses = el.className.trim().split(/\s+/).filter((c) => c && !c.includes(":") && !c.startsWith("__")).slice(0, 2);
        if (cleanClasses.length > 0) {
          const classSel = `${tagName}.${cleanClasses.join(".")}`;
          locators.push({
            type: "css",
            value: classSel,
            playwright: `page.locator('${classSel}')`,
          });
        }
      }

      // 9. XPath calculation
      const xpathSegments: string[] = [];
      let xpathAnchor = "";
      let xpathNode: Element | null = el;
      while (xpathNode) {
        if (xpathNode.id && !/^[0-9]|^[a-f0-9]{8,}/i.test(xpathNode.id)) {
          xpathAnchor = `//*[@id="${xpathNode.id}"]`;
          break;
        }
        if (xpathNode === document.body) {
          xpathAnchor = "//body";
          break;
        }
        if (xpathNode === document.documentElement) {
          xpathAnchor = "/html";
          break;
        }
        const xpathParent: Element | null = xpathNode.parentElement;
        let xpathIndex = 0;
        if (xpathParent) {
          for (const sibling of Array.from(xpathParent.children)) {
            if (sibling === xpathNode) break;
            if (sibling.tagName === xpathNode.tagName) xpathIndex++;
          }
        }
        xpathSegments.unshift(`/${xpathNode.tagName.toLowerCase()}[${xpathIndex + 1}]`);
        xpathNode = xpathParent;
      }
      const xpath = xpathAnchor + xpathSegments.join("");
      if (xpath) {
        locators.push({
          type: "xpath",
          value: xpath,
          playwright: `page.locator('xpath=${xpath}')`,
        });
      }

      // Best selector selection priority
      const bestSelector =
        locators.find((l) => l.type === "testId")?.value ||
        locators.find((l) => l.type === "id")?.value ||
        locators.find((l) => l.type === "name")?.value ||
        locators.find((l) => l.type === "placeholder")?.value ||
        locators.find((l) => l.type === "text")?.value ||
        locators.find((l) => l.type === "css")?.value ||
        xpath;

      return {
        tagName,
        id,
        name,
        type,
        text,
        placeholder,
        ariaLabel,
        testId,
        role,
        className: typeof el.className === "string" ? el.className.trim() : undefined,
        value: (el as HTMLInputElement).value || undefined,
        href: el.getAttribute("href") || undefined,
        isInput,
        isClickable,
        bestSelector,
        xpath,
        locators,
        boundingBox: {
          x: Math.round(rect.left),
          y: Math.round(rect.top),
          width: Math.round(rect.width),
          height: Math.round(rect.height),
        },
      };
    }, { x, y });
  } catch (err) {
    return null;
  }
}

async function getActiveElementInfo(page: Page): Promise<ElementInfo | null> {
  try {
    return await page.evaluate(() => {
      const el = document.activeElement;
      if (!el || el === document.body) return null;
      const rect = el.getBoundingClientRect();
      const tagName = el.tagName.toLowerCase();
      const id = el.id ? el.id.trim() : undefined;
      const name = el.getAttribute("name") || undefined;
      const placeholder = el.getAttribute("placeholder") || undefined;
      const testId = el.getAttribute("data-testid") || undefined;

      let bestSelector = tagName;
      if (testId) bestSelector = `[data-testid="${testId}"]`;
      else if (id) bestSelector = `#${CSS.escape(id)}`;
      else if (name) bestSelector = `[name="${CSS.escape(name)}"]`;
      else if (placeholder) bestSelector = `[placeholder="${CSS.escape(placeholder)}"]`;

      return {
        tagName,
        id,
        name,
        placeholder,
        testId,
        isInput: true,
        isClickable: false,
        bestSelector,
        xpath: `//${tagName}`,
        locators: [{ type: "css", value: bestSelector, playwright: `page.locator('${bestSelector}')` }],
        boundingBox: {
          x: Math.round(rect.left),
          y: Math.round(rect.top),
          width: Math.round(rect.width),
          height: Math.round(rect.height),
        },
      };
    });
  } catch {
    return null;
  }
}
