import { beforeEach, describe, expect, it, vi } from "vitest";

const dbMocks = vi.hoisted(() => ({
  saveAnalysis: vi.fn().mockResolvedValue(42),
  getAnalysisStats: vi.fn().mockResolvedValue({ analyzed: 3, threats: 1, highRisk: 1, safe: 2 }),
  listAnalyses: vi.fn().mockResolvedValue([]),
  clearAnalyses: vi.fn().mockResolvedValue(undefined),
}));
vi.mock("./db", () => dbMocks);

import { appRouter } from "./routers";
import type { TrpcContext } from "./_core/context";

const ctx = {
  user: { id: 7, openId: "test-user", name: "Test User", email: "test@example.com", role: "user", loginMethod: "test", createdAt: new Date(), updatedAt: new Date(), lastSignedIn: new Date() },
  req: { protocol: "https", headers: {} },
  res: { clearCookie: vi.fn() },
} as unknown as TrpcContext;

describe("protected analysis procedures", () => {
  beforeEach(() => vi.clearAllMocks());

  it("analyzes and persists a message for the signed-in user", async () => {
    const result = await appRouter.createCaller(ctx).analysis.message({ content: "Your account will be blocked today. Share the OTP now." });
    expect(result.riskScore).toBeGreaterThan(0);
    expect(result.signals.map(signal => signal.key)).toContain("otp_request");
    expect(dbMocks.saveAnalysis).toHaveBeenCalledWith(expect.objectContaining({ userId: 7, inputType: "message", riskLevel: result.riskLevel }));
  });

  it("reports a higher scam-likelihood percentage for the scam preset than a safe message", async () => {
    const caller = appRouter.createCaller(ctx);
    const scam = await caller.analysis.message({ content: "Your account requires immediate verification. Your KYC may expire today. Please verify your account using the provided link." });
    const safe = await caller.analysis.message({ content: "Hey, are you free for lunch tomorrow?" });
    expect(scam.riskScore).toBeGreaterThanOrEqual(0);
    expect(scam.riskScore).toBeLessThanOrEqual(100);
    expect(safe.riskScore).toBeGreaterThanOrEqual(0);
    expect(safe.riskScore).toBeLessThanOrEqual(100);
    expect(scam.riskScore).toBeGreaterThan(safe.riskScore);
    expect(scam.riskLevel).not.toBe("LOW");
  });

  it("accepts normal and arbitrary messages without treating them as errors", async () => {
    const caller = appRouter.createCaller(ctx);
    const normal = await caller.analysis.message({ content: "Hey, are you free for lunch tomorrow?" });
    const arbitrary = await caller.analysis.message({ content: "Raven clocks orbit quietly above the blue station." });
    expect(normal.riskLevel).toBe("LOW");
    expect(arbitrary.riskLevel).toBe("LOW");
    expect(dbMocks.saveAnalysis).toHaveBeenCalledTimes(2);
  });

  it.each([
    ["undefined", undefined],
    ["null", null],
    ["empty-string", ""],
    ["whitespace-only", "   "],
  ])("rejects %s message input with a controlled validation error", async (_label, content) => {
    const caller = appRouter.createCaller(ctx);
    await expect(caller.analysis.message({ content: content as unknown as string })).rejects.toThrowError(/Please enter at least 3 characters\./);
    await expect(caller.analysis.message({ content: content as unknown as string })).rejects.not.toThrowError(/undefined.*trim|Cannot read properties of undefined/);
    expect(dbMocks.saveAnalysis).not.toHaveBeenCalled();
  });

  it("rejects an overlong message before the detector runs", async () => {
    const caller = appRouter.createCaller(ctx);
    await expect(caller.analysis.message({ content: "x".repeat(10001) })).rejects.toThrowError(/Content is too long\./);
    await expect(caller.analysis.message({ content: "x".repeat(10001) })).rejects.not.toThrowError(/undefined.*trim|Cannot read properties of undefined/);
    expect(dbMocks.saveAnalysis).not.toHaveBeenCalled();
  });

  it("reports credential-safe AI status without exposing server credentials", async () => {
    const status = await appRouter.createCaller(ctx).analysis.status();
    expect(status).toHaveProperty("aiEnabled");
    expect(status.model).toMatch(/^gemini-/);
    expect(status).not.toHaveProperty("apiKey");
    expect(status).not.toHaveProperty("forgeApiKey");
  });

  it("delegates stats, filtered history, and clear history to scoped database helpers", async () => {
    const caller = appRouter.createCaller(ctx);
    await expect(caller.analysis.stats()).resolves.toEqual({ analyzed: 3, threats: 1, highRisk: 1, safe: 2 });
    await caller.analysis.history({ search: "KYC", riskLevel: "HIGH", inputType: "message" });
    expect(dbMocks.listAnalyses).toHaveBeenCalledWith(7, { search: "KYC", riskLevel: "HIGH", inputType: "message" });
    await caller.analysis.clearHistory();
    expect(dbMocks.clearAnalyses).toHaveBeenCalledWith(7);
  });
});
