import { describe, expect, it } from "vitest";
import { createApiApp } from "./app";

describe("serverless Express app", () => {
  it("constructs without listening and preserves API route registration", () => {
    const app = createApiApp() as typeof createApiApp extends () => infer T ? T & { _router?: { stack?: Array<{ route?: { path?: string }; name?: string }> } } : never;
    const stack = app._router?.stack ?? [];
    const paths = stack.flatMap(layer => {
      if (layer.route?.path) return [layer.route.path];
      if (layer.name === "router" && layer.handle && typeof layer.handle === "function") return [];
      return [];
    });

    expect(paths).toContain("/api/oauth/callback");
    expect(stack.some(layer => String((layer as any).regexp ?? "").includes("api\\/trpc"))).toBe(true);
  });
});
