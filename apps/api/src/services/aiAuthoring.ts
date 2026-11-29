import { z } from "zod";
import { env } from "../config/env.js";
import { AppError } from "../middleware/error.js";

export const AI_ACTIONS = [
  "navigate",
  "click",
  "type",
  "select",
  "hover",
  "press_key",
  "scroll",
  "wait",
  "assert_text",
  "assert_visible",
  "assert_title",
  "assert_url",
] as const;

export const generatedStepSchema = z.object({
  action: z.enum(AI_ACTIONS),
  target: z.string().optional(),
  value: z.string().optional(),
  description: z.string().min(1),
});

export type GeneratedStep = z.infer<typeof generatedStepSchema>;

export const ACTIONS_PROMPT = [
  "Allowed actions and their fields:",
  "- navigate: value = full URL",
  "- click: target = selector",
  "- type: target = selector, value = text to type",
  "- select: target = selector, value = option label",
  "- hover: target = selector",
  "- press_key: value = key name such as Enter",
  "- scroll: value = pixels",
  "- wait: value = milliseconds",
  "- assert_text: value = expected text, target = optional selector",
  "- assert_visible: target = selector",
  "- assert_title: value = expected title text",
  "- assert_url: value = expected URL text",
].join("\n");

export const STEPS_RESPONSE_SCHEMA = {
  type: "OBJECT",
  properties: {
    steps: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          action: { type: "STRING", enum: [...AI_ACTIONS] },
          target: { type: "STRING" },
          value: { type: "STRING" },
          description: { type: "STRING" },
        },
        required: ["action", "description"],
      },
    },
  },
  required: ["steps"],
};

export async function callGeminiJson(prompt: string, responseSchema: unknown): Promise<unknown> {
  if (!env.GEMINI_API_KEY) {
    throw new AppError(503, "AI features are not configured. Set GEMINI_API_KEY in the server .env file.");
  }

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${env.GEMINI_MODEL}:generateContent`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": env.GEMINI_API_KEY,
      },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.2,
          responseMimeType: "application/json",
          responseSchema,
        },
      }),
    },
  );

  if (!res.ok) {
    const detail = (await res.text()).slice(0, 200);
    throw new AppError(502, `Gemini request failed (${res.status}): ${detail}`);
  }

  const data = (await res.json()) as { candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }> };
  const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) {
    throw new AppError(502, "Gemini returned no content. Try again.");
  }

  try {
    return JSON.parse(text);
  } catch {
    throw new AppError(502, "Gemini returned an unreadable response. Try again.");
  }
}

export function parseSteps(raw: unknown): GeneratedStep[] {
  const rawSteps = (raw as { steps?: unknown[] })?.steps;
  if (!Array.isArray(rawSteps)) {
    throw new AppError(502, "Gemini response did not include a steps list.");
  }
  return rawSteps
    .map((step) => generatedStepSchema.safeParse(step))
    .filter((result) => result.success)
    .map((result) => result.data)
    .slice(0, 20);
}

function buildAuthoringPrompt(goal: string, url: string) {
  return [
    "You write browser test steps for TestPilot.",
    `Target website: ${url}`,
    `Goal: ${goal}`,
    "",
    "Return JSON with a steps array.",
    ACTIONS_PROMPT,
    "",
    "Rules:",
    `- Start with a navigate step to ${url}.`,
    "- Prefer selectors in this order: [data-testid='...'], [aria-label='...'], text=Visible text, input[name='...'], then CSS.",
    "- Never click a control that submits payment or places an order.",
    "- End with assertion steps that check the expected outcome.",
    "- Use at most 20 steps. Each description is one plain sentence.",
  ].join("\n");
}

export async function generateStepsFromGoal(goal: string, url: string): Promise<GeneratedStep[]> {
  const raw = await callGeminiJson(buildAuthoringPrompt(goal, url), STEPS_RESPONSE_SCHEMA);
  return parseSteps(raw);
}
