const parsePositiveInt = (value: string | undefined, fallback: number) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? Math.round(parsed) : fallback;
};

const configuredGeminiModel = process.env.GEMINI_MODEL?.trim() ?? "";

export const ENV = {
  appId: process.env.VITE_APP_ID ?? "",
  cookieSecret: process.env.JWT_SECRET ?? "",
  databaseUrl: process.env.DATABASE_URL ?? "",
  oAuthServerUrl: process.env.OAUTH_SERVER_URL ?? "",
  ownerOpenId: process.env.OWNER_OPEN_ID ?? "",
  isProduction: process.env.NODE_ENV === "production",
  forgeApiUrl: process.env.BUILT_IN_FORGE_API_URL ?? "",
  forgeApiKey: process.env.BUILT_IN_FORGE_API_KEY ?? "",
  // Gemini enrichment is opt-in; the platform Forge key remains server-only.
  geminiEnabled: process.env.GEMINI_AI_ENABLED === "true",
  geminiModel: configuredGeminiModel.startsWith("gemini-") ? configuredGeminiModel : "gemini-3-flash-preview",
  geminiTimeoutMs: parsePositiveInt(process.env.GEMINI_TIMEOUT_MS, 3500),
};
