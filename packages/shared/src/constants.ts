export const APP_NAME = "TestPilot Cloud";
export const APP_VERSION = "0.1.0";

export const BROWSERS = ["chromium", "firefox", "webkit"] as const;
export type Browser = (typeof BROWSERS)[number];

export const VIEWPORTS = {
  desktop: { width: 1920, height: 1080 },
  laptop: { width: 1366, height: 768 },
  tablet: { width: 768, height: 1024 },
  mobile: { width: 375, height: 812 },
} as const;

export const TEST_RUN_STATUSES = [
  "PENDING",
  "QUEUED",
  "RUNNING",
  "PASSED",
  "FAILED",
  "CANCELLED",
  "TIMED_OUT",
] as const;

export const PLAN_LIMITS = {
  FREE: { maxProjects: 3, maxExecutions: 100, maxConcurrency: 1, maxMembers: 3 },
  STARTER: { maxProjects: 10, maxExecutions: 500, maxConcurrency: 2, maxMembers: 5 },
  PROFESSIONAL: { maxProjects: 25, maxExecutions: 2000, maxConcurrency: 5, maxMembers: 15 },
  BUSINESS: { maxProjects: 100, maxExecutions: 10000, maxConcurrency: 10, maxMembers: 50 },
} as const;
