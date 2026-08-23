import { describe, expect, it } from "vitest";
import { isAnalysisResult, requireAnalysisResult } from "./analysis";

const validResult = {
  inputType: "message" as const,
  content: "Your account is ready for review.",
  riskScore: 0,
  riskLevel: "LOW",
  category: "General Message Risk",
  confidence: 58,
  signals: [],
  suspiciousEntities: { urls: [], phoneNumbers: [], emailAddresses: [], phrases: [] },
  explanation: "No strong scam indicators were found.",
  recommendedAction: "Verify unexpected requests independently.",
  analysisMethod: "RULE_ENGINE",
};

describe("analysis response contract", () => {
  it("accepts a complete safe or scam-shaped result", () => {
    expect(isAnalysisResult(validResult)).toBe(true);
    expect(requireAnalysisResult(validResult)).toEqual(validResult);
  });

  it.each([
    ["missing content", { ...validResult, content: undefined }],
    ["missing signals", { ...validResult, signals: undefined }],
    ["missing entities", { ...validResult, suspiciousEntities: undefined }],
    ["missing nested URL list", { ...validResult, suspiciousEntities: { ...validResult.suspiciousEntities, urls: undefined } }],
  ])("rejects %s before the result renderer reads it", (_label, value) => {
    expect(isAnalysisResult(value)).toBe(false);
    expect(() => requireAnalysisResult(value)).toThrow("analysis response was incomplete");
  });
});
