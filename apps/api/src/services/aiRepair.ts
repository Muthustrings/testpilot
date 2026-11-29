import { prisma } from "@testpilot/database";
import { AppError } from "../middleware/error.js";
import {
  ACTIONS_PROMPT,
  callGeminiJson,
  parseSteps,
  STEPS_RESPONSE_SCHEMA,
  type GeneratedStep,
} from "./aiAuthoring.js";

const REPAIR_SCHEMA = {
  type: "OBJECT",
  properties: {
    summary: { type: "STRING" },
    rationale: { type: "STRING" },
    confidence: { type: "STRING", enum: ["low", "medium", "high"] },
    steps: STEPS_RESPONSE_SCHEMA.properties.steps,
  },
  required: ["summary", "rationale", "confidence", "steps"],
};

export interface StepChange {
  index: number;
  before: string;
  after: string;
}

export interface RepairProposal {
  summary: string;
  rationale: string;
  confidence: "low" | "medium" | "high";
  steps: GeneratedStep[];
  changes: StepChange[];
}

function describeStep(step: GeneratedStep | undefined) {
  if (!step) return "";
  return [step.action, step.target, step.value ? `"${step.value}"` : undefined].filter(Boolean).join(" ");
}

export async function generateRepairProposal(runId: string): Promise<RepairProposal> {
  const run = await prisma.testRun.findUnique({
    where: { id: runId },
    include: {
      suite: true,
      testResults: true,
      logs: { orderBy: { timestamp: "desc" }, take: 40 },
    },
  });
  if (!run) {
    throw new AppError(404, "Test run not found");
  }
  if (run.status !== "FAILED") {
    throw new AppError(400, "Repair proposals are only available for failed runs");
  }
  if (!run.suite.testSteps) {
    throw new AppError(400, "This suite has no recorded steps to repair");
  }

  const oldSteps = JSON.parse(run.suite.testSteps) as GeneratedStep[];
  const failures = run.testResults
    .filter((result) => result.status === "FAILED")
    .map((result) => `${result.title}: ${result.errorMessage ?? "failed"}`);
  const logLines = run.logs
    .slice()
    .reverse()
    .map((log) => `[${log.level}] ${log.message}`);

  const prompt = [
    "You repair failing browser test steps for TestPilot.",
    "",
    "Current steps (JSON):",
    JSON.stringify(
      oldSteps.map(({ action, target, value, description }) => ({ action, target, value, description })),
      null,
      2,
    ),
    "",
    "Failures:",
    failures.join("\n") || "(no failure messages)",
    "",
    "Execution log (oldest first):",
    logLines.join("\n") || "(no log entries)",
    "",
    "Return JSON with: summary (one sentence), rationale (the likely cause and the fix, citing the evidence used), confidence (low, medium or high), and steps (the full corrected step list).",
    ACTIONS_PROMPT,
    "",
    "Rules:",
    "- Change as little as possible. Keep the same goal and assertions unless they are clearly wrong.",
    "- If the failure looks like a timing problem, add an explicit wait or an assert_visible on the element before acting.",
    "- If the failure looks like a real app bug rather than a test problem, keep the steps unchanged and use low confidence.",
    "- Never add clicks on payment or order buttons.",
  ].join("\n");

  const raw = (await callGeminiJson(prompt, REPAIR_SCHEMA)) as {
    summary?: string;
    rationale?: string;
    confidence?: string;
  };
  const steps = parseSteps(raw);

  const changes: StepChange[] = [];
  for (let i = 0; i < Math.max(oldSteps.length, steps.length); i++) {
    const before = describeStep(oldSteps[i]);
    const after = describeStep(steps[i]);
    if (before !== after) {
      changes.push({ index: i, before, after });
    }
  }

  const confidence = raw.confidence === "high" || raw.confidence === "medium" ? raw.confidence : "low";

  return {
    summary: raw.summary ?? "",
    rationale: raw.rationale ?? "",
    confidence,
    steps,
    changes,
  };
}
