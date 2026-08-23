import { z } from "zod";
import { invokeLLM } from "./_core/llm";
import { ENV } from "./_core/env";
import type { DetectionResult } from "./detection";

const geminiAssessmentSchema = z.object({
  category: z.string().trim().min(1).max(80),
  explanation: z.string().trim().min(1).max(700),
  recommendedAction: z.string().trim().min(1).max(700),
}).strict();

export type GeminiAssessment = z.infer<typeof geminiAssessmentSchema>;
export type GeminiInvoker = typeof invokeLLM;

type GeminiOptions = {
  enabled?: boolean;
  model?: string;
  timeoutMs?: number;
  invoke?: GeminiInvoker;
  credentialAvailable?: boolean;
};

const FALLBACK_TIMEOUT_MS = 3500;
const MAX_TIMEOUT_MS = 10000;

function textFromResponse(response: Awaited<ReturnType<GeminiInvoker>>): string {
  const content = response.choices?.[0]?.message?.content;
  if (typeof content === "string") return content;
  if (Array.isArray(content)) return content.filter(part => part.type === "text").map(part => part.text).join("\n");
  throw new Error("Gemini response did not contain text");
}

function parseAssessment(raw: string): GeminiAssessment {
  const trimmed = raw.trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "");
  return geminiAssessmentSchema.parse(JSON.parse(trimmed));
}

export async function enrichWithGemini(result: DetectionResult, options: GeminiOptions = {}): Promise<DetectionResult> {
  const enabled = options.enabled ?? ENV.geminiEnabled;
  const invoke = options.invoke ?? invokeLLM;
  const credentialAvailable = options.credentialAvailable ?? Boolean(ENV.forgeApiKey);
  if (!enabled || !credentialAvailable) return result;

  const timeoutMs = Math.min(Math.max(options.timeoutMs ?? (ENV.geminiTimeoutMs || FALLBACK_TIMEOUT_MS), 250), MAX_TIMEOUT_MS);
  try {
    const request = invoke({
      model: options.model ?? ENV.geminiModel,
      maxTokens: 700,
      messages: [
        { role: "system", content: "You are ScamShield XR's explanation layer. Keep the deterministic rule-engine score, risk level, and signals authoritative. Return JSON only with category, explanation, and recommendedAction. Never claim certainty, never ask the user to share secrets, and recommend independent verification." },
        { role: "user", content: JSON.stringify({ inputType: result.inputType, content: result.content, riskScore: result.riskScore, riskLevel: result.riskLevel, signals: result.signals.map(signal => ({ name: signal.name, severity: signal.severity, explanation: signal.explanation })) }) },
      ],
      response_format: {
        type: "json_schema",
        json_schema: {
          name: "scamshield_explanation",
          strict: true,
          schema: {
            type: "object",
            properties: {
              category: { type: "string" },
              explanation: { type: "string" },
              recommendedAction: { type: "string" },
            },
            required: ["category", "explanation", "recommendedAction"],
            additionalProperties: false,
          },
        },
      },
      timeoutMs,
    });
    const response = await Promise.race([
      request,
      new Promise<never>((_, reject) => setTimeout(() => reject(new Error("Gemini request timed out")), timeoutMs)),
    ]);
    const assessment = parseAssessment(textFromResponse(response));
    return { ...result, ...assessment, analysisMethod: "AI_PLUS_RULES" };
  } catch (error) {
    console.warn("[Gemini] Enrichment unavailable; using rule engine fallback:", error instanceof Error ? error.message : "unknown error");
    return result;
  }
}

export function validateGeminiAssessment(value: unknown): GeminiAssessment {
  return geminiAssessmentSchema.parse(value);
}
