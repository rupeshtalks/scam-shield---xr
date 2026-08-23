import { afterEach, describe, expect, it } from "vitest";
import { analyzeContent } from "./detection";
import { clearAnalyses, getAnalysisStats, listAnalyses, saveAnalysis } from "./db";

const userId = 987654321;
const dbAvailable = Boolean(process.env.DATABASE_URL);

const persist = (content: string) => {
  const result = analyzeContent(content);
  return saveAnalysis({ userId, inputType: "message", content: result.content, preview: result.content.slice(0, 20), riskScore: result.riskScore, riskLevel: result.riskLevel, category: result.category, confidence: result.confidence, signalsJson: JSON.stringify(result.signals), entitiesJson: JSON.stringify(result.suspiciousEntities), explanation: result.explanation, recommendedAction: result.recommendedAction, analysisMethod: result.analysisMethod });
};

describe.skipIf(!dbAvailable)("analysis history database integration", () => {
  afterEach(async () => { await clearAnalyses(userId); });

  it("persists rows, searches full content, orders history, and calculates real summary statistics", async () => {
    const safe = "Your appointment reminder is ready in the official app.";
    const scam = "Your account will be blocked today. Share the OTP immediately at https://bit.ly/verify";
    const longText = "A".repeat(80) + " UNIQUE_FULL_CONTENT_TOKEN";
    await persist(safe);
    await persist(scam);
    await persist(longText);
    
    const all = await listAnalyses(userId);
    const critical = await listAnalyses(userId, { riskLevel: "CRITICAL" });
    const searched = await listAnalyses(userId, { search: "UNIQUE_FULL_CONTENT_TOKEN" });
    const oldest = await listAnalyses(userId, { sort: "oldest" });
    expect(all).toHaveLength(3);
    expect(critical).toHaveLength(1);
    expect(searched).toHaveLength(1);
    expect(searched[0]?.content).toContain("UNIQUE_FULL_CONTENT_TOKEN");
    expect(oldest[0]?.content).toContain("appointment reminder");
    expect(await getAnalysisStats(userId)).toMatchObject({ analyzed: 3, threats: 1, safe: 2 });
    await clearAnalyses(userId);
    expect(await listAnalyses(userId)).toHaveLength(0);
    expect(await getAnalysisStats(userId)).toMatchObject({ analyzed: 0, threats: 0, safe: 0, highRisk: 0 });
  }, 15000);

  it("redacts obvious secret values only at the persistence boundary", async () => {
    const content = "Your OTP: 847201 is needed at https://example.com/verify?token=secret-value";
    const result = analyzeContent(content);
    await saveAnalysis({ userId, inputType: "message", content: result.content, preview: result.content.slice(0, 20), riskScore: result.riskScore, riskLevel: result.riskLevel, category: result.category, confidence: result.confidence, signalsJson: JSON.stringify(result.signals), entitiesJson: JSON.stringify(result.suspiciousEntities), explanation: result.explanation, recommendedAction: result.recommendedAction, analysisMethod: result.analysisMethod });

    expect(result.content).toContain("847201");
    const rows = await listAnalyses(userId);
    expect(rows).toHaveLength(1);
    expect(rows[0]?.content).toContain("OTP: [redacted]");
    expect(rows[0]?.content).toContain("token=[redacted]");
    expect(rows[0]?.content).not.toContain("847201");
    expect(rows[0]?.content).not.toContain("secret-value");
  }, 15000);
});
