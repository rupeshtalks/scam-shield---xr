import { describe, expect, it } from "vitest";
import { analyzeContent, analyzeUrl } from "./detection";

describe("ScamShield detection engine", () => {
  it("keeps a routine notification low risk", () => {
    const result = analyzeContent("Your monthly statement is ready in the official banking app. No action is required.");
    expect(result.riskLevel).toBe("LOW");
    expect(result.riskScore).toBeLessThan(25);
    expect(result.signals).toHaveLength(0);
  });

  it("combines transparent signals for a scam test", () => {
    const result = analyzeContent("Your account will be blocked today. Verify your KYC and share the OTP at https://bit.ly/verify-now");
    expect(result.riskScore).toBeGreaterThanOrEqual(75);
    expect(result.riskLevel).toBe("CRITICAL");
    expect(result.signals.map(signal => signal.key)).toEqual(expect.arrayContaining(["urgent_language", "impersonation", "threat_language", "otp_request", "shortened_url", "suspicious_url"]));
    expect(result.explanation).toContain("commonly associated");
  });

  it("analyzes URLs locally without opening them", () => {
    const result = analyzeUrl("http://198.51.100.10/update.apk");
    expect(result.inputType).toBe("url");
    expect(result.signals.map(signal => signal.key)).toEqual(expect.arrayContaining(["apk_link", "ip_host", "no_https"]));
    expect(result.riskScore).toBeGreaterThan(50);
  });

  it("returns a controlled validation error for undefined detector input", () => {
    expect(() => analyzeContent(undefined as unknown as string)).toThrow("Message content is required.");
  });

  it("rejects malformed URLs", () => {
    expect(() => analyzeUrl("not a url")).toThrow("Invalid URL");
  });
});
