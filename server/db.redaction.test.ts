import { describe, expect, it } from "vitest";
import { redactSensitiveContent } from "./db";

describe("redactSensitiveContent", () => {
  it("redacts labeled secrets while preserving safe context", () => {
    const value = "Your OTP: 847201 and password=correct-horse. Contact support if needed.";
    const redacted = redactSensitiveContent(value);

    expect(redacted).toContain("OTP: [redacted]");
    expect(redacted).toContain("password: [redacted]");
    expect(redacted).toContain("Contact support if needed.");
    expect(redacted).not.toContain("847201");
    expect(redacted).not.toContain("correct-horse");
  });

  it("redacts card values and sensitive URL query parameters", () => {
    const value = "Card number: 4111 1111 1111 1111 https://example.com/verify?token=secret-value&next=home";
    const redacted = redactSensitiveContent(value);

    expect(redacted).toContain("Card number: [redacted]");
    expect(redacted).toContain("token=[redacted]");
    expect(redacted).toContain("next=home");
    expect(redacted).not.toContain("4111");
    expect(redacted).not.toContain("secret-value");
  });
});
