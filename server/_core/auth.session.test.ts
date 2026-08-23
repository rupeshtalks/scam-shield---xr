import { describe, expect, it } from "vitest";
import { decodeOAuthState, encodeOAuthState } from "@shared/const";
import { sdk } from "./sdk";

describe("authentication session flow", () => {
  it("accepts a valid session when the OAuth profile has no display name", async () => {
    const token = await sdk.signSession({ openId: "auth-user-without-name", appId: "test-app", name: "" });
    await expect(sdk.verifySession(token)).resolves.toEqual({ openId: "auth-user-without-name", appId: "test-app", name: "" });
  });

  it("rejects a session with a missing identity", async () => {
    const token = await sdk.signSession({ openId: "", appId: "test-app", name: "" });
    await expect(sdk.verifySession(token)).resolves.toBeNull();
  });

  it("round-trips the intended protected return path through OAuth state", () => {
    const encoded = encodeOAuthState({ redirectUri: "https://app.example/api/oauth/callback", nonce: "nonce", returnPath: "/dashboard" });
    expect(decodeOAuthState(encoded)).toMatchObject({ nonce: "nonce", returnPath: "/dashboard" });
  });
});
