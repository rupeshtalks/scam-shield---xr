import { afterEach, describe, expect, it, vi } from "vitest";
import { COOKIE_NAME } from "../shared/const";
import * as db from "./db";
import { sdk } from "./_core/sdk";

const user = {
  id: 7,
  openId: "request-auth-user",
  name: "Request Auth User",
  email: "request@example.com",
  loginMethod: "manus",
  role: "user" as const,
  createdAt: new Date(),
  updatedAt: new Date(),
  lastSignedIn: new Date(),
};

describe("sdk.authenticateRequest", () => {
  afterEach(() => vi.restoreAllMocks());

  it("recognizes a valid session cookie and refreshes the user sign-in timestamp", async () => {
    const token = await sdk.signSession({ openId: user.openId, appId: "test-app", name: user.name });
    const getUserByOpenId = vi.spyOn(db, "getUserByOpenId").mockResolvedValue(user);
    const upsertUser = vi.spyOn(db, "upsertUser").mockResolvedValue(undefined);

    await expect(sdk.authenticateRequest({ headers: { cookie: `${COOKIE_NAME}=${token}` } } as any)).resolves.toEqual(user);
    expect(getUserByOpenId).toHaveBeenCalledWith(user.openId);
    expect(upsertUser).toHaveBeenCalledWith(expect.objectContaining({ openId: user.openId, lastSignedIn: expect.any(Date) }));
  });

  it("falls back to a bearer session when the cookie is unavailable", async () => {
    const token = await sdk.signSession({ openId: user.openId, appId: "test-app", name: user.name });
    vi.spyOn(db, "getUserByOpenId").mockResolvedValue(user);
    vi.spyOn(db, "upsertUser").mockResolvedValue(undefined);

    await expect(sdk.authenticateRequest({ headers: { authorization: `Bearer ${token}` } } as any)).resolves.toEqual(user);
  });

  it("rejects an invalid or missing session before touching user persistence", async () => {
    const getUserByOpenId = vi.spyOn(db, "getUserByOpenId");

    await expect(sdk.authenticateRequest({ headers: {} } as any)).rejects.toMatchObject({ statusCode: 403, message: "Invalid session cookie" });
    expect(getUserByOpenId).not.toHaveBeenCalled();
  });
});
