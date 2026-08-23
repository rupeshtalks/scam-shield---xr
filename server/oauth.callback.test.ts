import { beforeEach, describe, expect, it, vi } from "vitest";
import { COOKIE_NAME, encodeOAuthState, OAUTH_STATE_COOKIE } from "../shared/const";

const mocks = vi.hoisted(() => ({
  exchangeCodeForToken: vi.fn(),
  getUserInfo: vi.fn(),
  createSessionToken: vi.fn(),
  upsertUser: vi.fn(),
}));
const { exchangeCodeForToken, getUserInfo, createSessionToken, upsertUser } = mocks;

vi.mock("./_core/sdk", () => ({
  sdk: {
    exchangeCodeForToken: mocks.exchangeCodeForToken,
    getUserInfo: mocks.getUserInfo,
    createSessionToken: mocks.createSessionToken,
  },
}));
vi.mock("./db", () => ({ upsertUser: mocks.upsertUser }));

import { registerOAuthRoutes } from "./_core/oauth";

type RouteHandler = (req: any, res: any) => Promise<void>;

function createHarness() {
  let handler: RouteHandler | undefined;
  const cookies: Array<{ name: string; value: string; options: Record<string, unknown> }> = [];
  const clearedCookies: Array<{ name: string; options: Record<string, unknown> }> = [];
  const redirects: Array<{ status: number; path: string }> = [];
  const jsonResponses: Array<{ status: number; body: unknown }> = [];

  const app = {
    get: (path: string, callback: RouteHandler) => {
      expect(path).toBe("/api/oauth/callback");
      handler = callback;
    },
  };
  const res = {
    status(code: number) {
      return {
        json(body: unknown) {
          jsonResponses.push({ status: code, body });
        },
      };
    },
    clearCookie(name: string, options: Record<string, unknown>) {
      clearedCookies.push({ name, options });
    },
    cookie(name: string, value: string, options: Record<string, unknown>) {
      cookies.push({ name, value, options });
    },
    redirect(status: number, path: string) {
      redirects.push({ status, path });
    },
  };

  registerOAuthRoutes(app as any);
  if (!handler) throw new Error("OAuth callback route was not registered");
  return { handler, res, cookies, clearedCookies, redirects, jsonResponses };
}

function createRequest(state: string, nonce: string, returnPath?: string) {
  return {
    query: { code: "oauth-code", state },
    headers: { cookie: `${OAUTH_STATE_COOKIE}=${nonce}` },
    protocol: "https",
    secure: true,
  };
}

describe("OAuth callback", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    exchangeCodeForToken.mockResolvedValue({ accessToken: "access-token" });
    getUserInfo.mockResolvedValue({
      openId: "oauth-user",
      name: "OAuth User",
      email: "oauth@example.com",
      loginMethod: "manus",
    });
    createSessionToken.mockResolvedValue("signed-session-token");
    upsertUser.mockResolvedValue(undefined);
  });

  it("creates a secure session cookie and redirects to the requested dashboard path", async () => {
    const nonce = "nonce-123";
    const state = encodeOAuthState({ redirectUri: "https://app.example.test/api/oauth/callback", nonce, returnPath: "/history" });
    const harness = createHarness();

    await harness.handler(createRequest(state, nonce), harness.res);

    expect(exchangeCodeForToken).toHaveBeenCalledWith("oauth-code", state);
    expect(upsertUser).toHaveBeenCalledWith(expect.objectContaining({ openId: "oauth-user" }));
    expect(createSessionToken).toHaveBeenCalledWith("oauth-user", expect.objectContaining({ expiresInMs: expect.any(Number) }));
    expect(harness.cookies).toEqual([
      expect.objectContaining({
        name: COOKIE_NAME,
        value: "signed-session-token",
        options: expect.objectContaining({ httpOnly: true, path: "/", sameSite: "none", secure: true }),
      }),
    ]);
    expect(harness.clearedCookies[0]).toEqual(expect.objectContaining({ name: OAUTH_STATE_COOKIE }));
    expect(harness.redirects).toEqual([{ status: 302, path: "/history" }]);
    expect(harness.jsonResponses).toHaveLength(0);
  });

  it("falls back to the dashboard for an unsafe return path", async () => {
    const nonce = "nonce-456";
    const state = encodeOAuthState({ redirectUri: "https://app.example.test/api/oauth/callback", nonce, returnPath: "//evil.example.test" });
    const harness = createHarness();

    await harness.handler(createRequest(state, nonce), harness.res);

    expect(harness.redirects).toEqual([{ status: 302, path: "/dashboard" }]);
  });

  it("rejects a callback when the state nonce does not match the cookie", async () => {
    const state = encodeOAuthState({ redirectUri: "https://app.example.test/api/oauth/callback", nonce: "expected" });
    const harness = createHarness();

    await harness.handler(createRequest(state, "different"), harness.res);

    expect(harness.jsonResponses).toEqual([{ status: 403, body: { error: "invalid oauth state" } }]);
    expect(exchangeCodeForToken).not.toHaveBeenCalled();
    expect(harness.cookies).toHaveLength(0);
  });
});
