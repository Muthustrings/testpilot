import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatDuration(ms: number | null | undefined): string {
  if (!ms) return "—";
  if (ms < 1000) return `${ms}ms`;
  if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
  const minutes = Math.floor(ms / 60000);
  const seconds = Math.round((ms % 60000) / 1000);
  return `${minutes}m ${seconds}s`;
}

export function formatDate(date: string | Date): string {
  return new Date(date).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function getStatusColor(status: string): string {
  switch (status) {
    case "PASSED":
      return "text-green-400";
    case "FAILED":
      return "text-red-400";
    case "RUNNING":
      return "text-blue-400";
    case "PENDING":
    case "QUEUED":
      return "text-yellow-400";
    case "SKIPPED":
      return "text-gray-400";
    case "CANCELLED":
    case "TIMED_OUT":
      return "text-orange-400";
    default:
      return "text-muted-foreground";
  }
}

export function getBrowserIcon(browser: string): string {
  switch (browser?.toUpperCase()) {
    case "CHROMIUM":
      return "chrome";
    case "FIREFOX":
      return "firefox";
    case "WEBKIT":
      return "safari";
    default:
      return "globe";
  }
}
