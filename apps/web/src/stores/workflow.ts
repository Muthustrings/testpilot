import { create } from "zustand";

export interface TestStep {
  id: string;
  num: number;
  title: string;
  desc: string;
  action: string;
  kind?: string;
  target?: string;
  value?: string;
}

export interface WorkflowState {
  currentTestTitle: string;
  websiteUrl: string;
  environment: string;
  loginState: string;
  steps: TestStep[];
  assertions: string[];
  suiteId: string | null;
  lastRunId: string | null;
  lastRunStatus: "PASSED" | "FAILED" | "FLAKY" | "RUNNING" | null;
  aiRepairApplied: boolean;

  setTestInfo: (info: {
    title: string;
    url: string;
    environment?: string;
    loginState?: string;
    steps: TestStep[];
    assertions: string[];
  }) => void;
  setSuiteId: (suiteId: string) => void;
  setLastRun: (runId: string, status: "PASSED" | "FAILED" | "FLAKY" | "RUNNING") => void;
  applyAiRepair: () => void;
}

const LABEL_TO_KIND: Record<string, string> = {
  "Open page": "navigate",
  Click: "click",
  "Type text": "type",
  Select: "select",
  Hover: "hover",
  "Press key": "press_key",
  Scroll: "scroll",
  Assert: "assert_text",
};

export function toCodegenStep(step: TestStep) {
  const action = step.kind || LABEL_TO_KIND[step.action] || step.action;
  return {
    id: step.id,
    action,
    target: step.target,
    value: action === "navigate" ? step.value || step.target : step.value,
    description: step.desc || step.title,
  };
}

export const useWorkflowStore = create<WorkflowState>((set) => ({
  currentTestTitle: "Guest checkout with saved address",
  websiteUrl: "https://staging.northwind-shop.test",
  environment: "Staging",
  loginState: "Guest",
  steps: [
    {
      id: "1",
      num: 1,
      title: "Open the store home page",
      desc: "Go to the staging storefront as a guest shopper.",
      action: "Open page",
      target: "https://staging.northwind-shop.test",
    },
    {
      id: "2",
      num: 2,
      title: 'Search for "Trail Runner 2"',
      desc: "Type into the search box and press Enter.",
      action: "Type text",
      target: '[aria-label="Search products"]',
      value: "Trail Runner 2",
    },
    {
      id: "3",
      num: 3,
      title: "Add the first result to the cart",
      desc: "Select size 9 if a size is required, then click Add to cart.",
      action: "Click",
      target: 'button:has-text("Add to cart")',
    },
    {
      id: "4",
      num: 4,
      title: "Open the cart",
      desc: "Use the cart icon in the header.",
      action: "Click",
      target: '[aria-label="Cart"]',
    },
  ],
  assertions: [
    "The cart badge shows 1 item.",
    "The order summary total equals $95.50 ($89.00 + $6.50 shipping).",
    "The page title contains Your cart.",
  ],
  suiteId: null,
  lastRunId: null,
  lastRunStatus: null,
  aiRepairApplied: false,

  setTestInfo: (info) =>
    set({
      currentTestTitle: info.title,
      websiteUrl: info.url,
      environment: info.environment || "Staging",
      loginState: info.loginState || "Guest",
      steps: info.steps,
      assertions: info.assertions,
      suiteId: null,
    }),

  setSuiteId: (suiteId) => set({ suiteId }),

  setLastRun: (runId, status) => set({ lastRunId: runId, lastRunStatus: status }),

  applyAiRepair: () => set({ aiRepairApplied: true, lastRunStatus: "PASSED" }),
}));
