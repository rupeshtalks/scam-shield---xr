import { describe, expect, it, vi } from "vitest";
import { analyzeContent } from "./detection";
import { enrichWithGemini } from "./gemini";

const baseResult = analyzeContent("Your account requires immediate verification. Please share the OTP now.");
const response = (content: string) => ({ choices: [{ index: 0, message: { role: "assistant" as const, content }, finish_reason: "stop" }] }) as any;

describe("Gemini enrichment", () => {
  it("keeps the rule score authoritative while accepting a valid structured explanation", async () => {
    const invoke = vi.fn().mockResolvedValue(response(JSON.stringify({ category: "Account phishing", explanation: "The message combines urgency with a request for a one-time code.", recommendedAction: "Do not share the code; verify the sender through the official app." })));
    const result = await enrichWithGemini(baseResult, { enabled: true, invoke });
    expect(result.analysisMethod).toBe("AI_PLUS_RULES");
    expect(result.riskScore).toBe(baseResult.riskScore);
    expect(result.category).toBe("Account phishing");
    expect(invoke).toHaveBeenCalledOnce();
  });

  it.each([
    ["malformed JSON", () => Promise.resolve(response("not json"))],
    ["schema mismatch", () => Promise.resolve(response(JSON.stringify({ category: "", explanation: "", recommendedAction: "" })))],
    ["provider error", () => Promise.reject(new Error("provider unavailable"))],
  ])("falls back to the rule result on %s", async (_label, implementation) => {
    const result = await enrichWithGemini(baseResult, { enabled: true, invoke: implementation as any });
    expect(result).toEqual(baseResult);
    expect(result.analysisMethod).toBe("RULE_ENGINE");
  });

  it("falls back when the provider exceeds the bounded timeout", async () => {
    const invoke = vi.fn(() => new Promise<any>(() => undefined));
    const result = await enrichWithGemini(baseResult, { enabled: true, timeoutMs: 250, invoke });
    expect(result).toEqual(baseResult);
  }, 2000);

  it("falls back without calling a provider when the server credential is missing", async () => {
    const invoke = vi.fn();
    const result = await enrichWithGemini(baseResult, { enabled: true, credentialAvailable: false, invoke });
    expect(result).toEqual(baseResult);
    expect(invoke).not.toHaveBeenCalled();
  });

  it("does not call Gemini when the feature is disabled", async () => {
    const invoke = vi.fn();
    const result = await enrichWithGemini(baseResult, { enabled: false, invoke });
    expect(result).toEqual(baseResult);
    expect(invoke).not.toHaveBeenCalled();
  });
});
