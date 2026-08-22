import { afterEach, describe, expect, it } from "vitest";
import { analyzeContent } from "./detection";
import { clearAnalyses, getAnalysisStats, listAnalyses, saveAnalysis } from "./db";

const userId = 987654321;
const dbAvailable = Boolean(process.env.DATABASE_URL);

describe.skipIf(!dbAvailable)("analysis history database integration", () => {
  afterEach(async () => { await clearAnalyses(userId); });

  it("persists rows, filters history, and calculates real summary statistics", async () => {
    const safe = analyzeContent("Your appointment reminder is ready in the official app.");
    const scam = analyzeContent("Your account will be blocked today. Share the OTP immediately at https://bit.ly/verify");
    await saveAnalysis({ userId, inputType: "message", content: safe.content, preview: safe.content, riskScore: safe.riskScore, riskLevel: safe.riskLevel, category: safe.category, confidence: safe.confidence, signalsJson: JSON.stringify(safe.signals), entitiesJson: JSON.stringify(safe.suspiciousEntities), explanation: safe.explanation, recommendedAction: safe.recommendedAction, analysisMethod: safe.analysisMethod });
    await saveAnalysis({ userId, inputType: "message", content: scam.content, preview: scam.content, riskScore: scam.riskScore, riskLevel: scam.riskLevel, category: scam.category, confidence: scam.confidence, signalsJson: JSON.stringify(scam.signals), entitiesJson: JSON.stringify(scam.suspiciousEntities), explanation: scam.explanation, recommendedAction: scam.recommendedAction, analysisMethod: scam.analysisMethod });
    const all = await listAnalyses(userId);
    const critical = await listAnalyses(userId, { riskLevel: "CRITICAL" });
    const searched = await listAnalyses(userId, { search: "OTP" });
    expect(all).toHaveLength(2);
    expect(critical).toHaveLength(1);
    expect(searched).toHaveLength(1);
    expect(searched[0]?.signals).toEqual(expect.arrayContaining([expect.objectContaining({ key: "otp_request" })]));
    expect(await getAnalysisStats(userId)).toMatchObject({ analyzed: 2, threats: 1, safe: 1 });
    await clearAnalyses(userId);
    expect(await listAnalyses(userId)).toHaveLength(0);
    expect(await getAnalysisStats(userId)).toMatchObject({ analyzed: 0, threats: 0, highRisk: 0, safe: 0 });
  }, 15000);
});
