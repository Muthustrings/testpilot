import { chromium, type Browser, type BrowserContext, type Page } from "playwright";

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

export interface RecordedStep {
  id: string;
  action: string;
  target?: string;
  value?: string;
  description?: string;
  timestamp: number;
}

const sessions = new Map<string, RecorderSession>();

export async function createRecorderSession(sessionId: string, targetUrl: string): Promise<RecorderSession> {
  if (sessions.has(sessionId)) {
    throw new Error("Session already exists");
  }

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({
    viewport: { width: 1280, height: 720 },
  });
  const page = await context.newPage();

  await page.goto(targetUrl, { waitUntil: "domcontentloaded", timeout: 15000 });

  const session: RecorderSession = {
    id: sessionId,
    browser,
    context,
    page,
    targetUrl,
    steps: [],
    streaming: false,
  };

  sessions.set(sessionId, session);
  return session;
}

export async function captureScreenshot(sessionId: string): Promise<Buffer> {
  const session = sessions.get(sessionId);
  if (!session) throw new Error("Session not found");
  return session.page.screenshot({ type: "jpeg", quality: 60 });
}

export async function performAction(
  sessionId: string,
  action: string,
  payload: { x?: number; y?: number; selector?: string; value?: string; url?: string; key?: string },
): Promise<RecordedStep | null> {
  const session = sessions.get(sessionId);
  if (!session) throw new Error("Session not found");

  const page = session.page;
  let step: RecordedStep | null = null;

  switch (action) {
    case "click": {
      if (payload.x !== undefined && payload.y !== undefined) {
        const selector = await getSelectorAtPoint(page, payload.x, payload.y);
        await page.mouse.click(payload.x, payload.y);
        step = {
          id: crypto.randomUUID(),
          action: "click",
          target: selector || `[${payload.x}, ${payload.y}]`,
          description: `Click on ${selector || "element"}`,
          timestamp: Date.now(),
        };
      }
      break;
    }
    case "type": {
      if (payload.value) {
        const activeSelector = await getActiveElementSelector(page);
        await page.keyboard.type(payload.value);
        step = {
          id: crypto.randomUUID(),
          action: "type",
          target: activeSelector || payload.selector || "",
          value: payload.value,
          description: `Type "${payload.value}"`,
          timestamp: Date.now(),
        };
      }
      break;
    }
    case "navigate": {
      if (payload.url) {
        await page.goto(payload.url, { waitUntil: "domcontentloaded", timeout: 15000 });
        step = {
          id: crypto.randomUUID(),
          action: "navigate",
          value: payload.url,
          description: `Navigate to ${payload.url}`,
          timestamp: Date.now(),
        };
      }
      break;
    }
    case "press_key": {
      if (payload.key) {
        await page.keyboard.press(payload.key);
        step = {
          id: crypto.randomUUID(),
          action: "press_key",
          value: payload.key,
          description: `Press ${payload.key}`,
          timestamp: Date.now(),
        };
      }
      break;
    }
    case "scroll": {
      const amount = payload.y || 300;
      await page.mouse.wheel(0, amount);
      step = {
        id: crypto.randomUUID(),
        action: "scroll",
        value: String(Math.abs(amount)),
        description: `Scroll ${amount > 0 ? "down" : "up"} ${Math.abs(amount)}px`,
        timestamp: Date.now(),
      };
      break;
    }
    case "hover": {
      if (payload.x !== undefined && payload.y !== undefined) {
        const selector = await getSelectorAtPoint(page, payload.x, payload.y);
        await page.mouse.move(payload.x, payload.y);
        step = {
          id: crypto.randomUUID(),
          action: "hover",
          target: selector || "",
          description: `Hover over ${selector || "element"}`,
          timestamp: Date.now(),
        };
      }
      break;
    }
    case "select": {
      if (payload.selector && payload.value) {
        await page.selectOption(payload.selector, payload.value);
        step = {
          id: crypto.randomUUID(),
          action: "select",
          target: payload.selector,
          value: payload.value,
          description: `Select "${payload.value}"`,
          timestamp: Date.now(),
        };
      }
      break;
    }
    case "assert_text": {
      const text = payload.value || "";
      const selector = payload.selector;
      let actual = "";
      if (selector) {
        actual = await page.locator(selector).textContent().catch(() => "") || "";
      } else {
        actual = await page.evaluate(() => document.body.innerText).catch(() => "");
      }
      const passed = actual.includes(text);
      step = {
        id: crypto.randomUUID(),
        action: "assert_text",
        target: selector || undefined,
        value: text,
        description: `Assert text "${text}" ${passed ? "found" : "NOT found"}`,
        timestamp: Date.now(),
      };
      break;
    }
    case "assert_visible": {
      const selector = payload.selector || "";
      let visible = false;
      try {
        visible = await page.locator(selector).isVisible();
      } catch { /* element not found */ }
      step = {
        id: crypto.randomUUID(),
        action: "assert_visible",
        target: selector,
        description: `Assert "${selector}" ${visible ? "is visible" : "NOT visible"}`,
        timestamp: Date.now(),
      };
      break;
    }
    case "assert_title": {
      const expected = payload.value || "";
      const title = await page.title().catch(() => "");
      const passed = title.includes(expected);
      step = {
        id: crypto.randomUUID(),
        action: "assert_title",
        value: expected,
        description: `Assert title contains "${expected}" ${passed ? "(pass)" : "(fail)"}`,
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
        description: `Assert URL contains "${expected}" ${passed ? "(pass)" : "(fail)"}`,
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

async function getSelectorAtPoint(page: Page, x: number, y: number): Promise<string> {
  try {
    return await page.evaluate(({ x, y }) => {
      const el = document.elementFromPoint(x, y);
      if (!el) return "";

      if (el.id) return `#${el.id}`;

      const text = el.textContent?.trim();
      if (text && text.length < 30 && text.length > 0) {
        const tag = el.tagName.toLowerCase();
        if (["a", "button", "h1", "h2", "h3", "label", "span"].includes(tag)) {
          return `text=${text}`;
        }
      }

      if (el.getAttribute("name")) return `[name="${el.getAttribute("name")}"]`;
      if (el.getAttribute("data-testid")) return `[data-testid="${el.getAttribute("data-testid")}"]`;
      if (el.getAttribute("aria-label")) return `[aria-label="${el.getAttribute("aria-label")}"]`;
      if (el.getAttribute("placeholder")) return `[placeholder="${el.getAttribute("placeholder")}"]`;
      if (el.className && typeof el.className === "string") {
        const cls = el.className.split(" ").filter(Boolean)[0];
        if (cls) return `.${cls}`;
      }

      const tag = el.tagName.toLowerCase();
      return tag;
    }, { x, y });
  } catch {
    return "";
  }
}

async function getActiveElementSelector(page: Page): Promise<string> {
  try {
    return await page.evaluate(() => {
      const el = document.activeElement;
      if (!el || el === document.body) return "";
      if (el.id) return `#${el.id}`;
      if (el.getAttribute("name")) return `[name="${el.getAttribute("name")}"]`;
      if (el.getAttribute("data-testid")) return `[data-testid="${el.getAttribute("data-testid")}"]`;
      if (el.getAttribute("placeholder")) return `[placeholder="${el.getAttribute("placeholder")}"]`;
      const tag = el.tagName.toLowerCase();
      const type = el.getAttribute("type");
      if (type) return `${tag}[type="${type}"]`;
      return tag;
    });
  } catch {
    return "";
  }
}
