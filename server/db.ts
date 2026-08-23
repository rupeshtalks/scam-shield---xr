import { and, asc, desc, eq, like, or } from "drizzle-orm";
import { drizzle } from "drizzle-orm/mysql2";
import { analysisHistory, InsertAnalysisHistory, InsertUser, users } from "../drizzle/schema";
import { ENV } from "./_core/env";

let _db: ReturnType<typeof drizzle> | null = null;

export async function getDb() {
  if (!_db && process.env.DATABASE_URL) {
    try { _db = drizzle(process.env.DATABASE_URL); }
    catch (error) { console.warn("[Database] Failed to connect:", error); _db = null; }
  }
  return _db;
}

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.openId) throw new Error("User openId is required for upsert");
  const db = await getDb();
  if (!db) return;
  const values: InsertUser = { openId: user.openId };
  const updateSet: Record<string, unknown> = {};
  for (const field of ["name", "email", "loginMethod"] as const) {
    if (user[field] !== undefined) { values[field] = user[field] ?? null; updateSet[field] = user[field] ?? null; }
  }
  if (user.lastSignedIn !== undefined) { values.lastSignedIn = user.lastSignedIn; updateSet.lastSignedIn = user.lastSignedIn; }
  if (user.role !== undefined) { values.role = user.role; updateSet.role = user.role; }
  else if (user.openId === ENV.ownerOpenId) { values.role = "admin"; updateSet.role = "admin"; }
  values.lastSignedIn ??= new Date();
  if (!Object.keys(updateSet).length) updateSet.lastSignedIn = new Date();
  await db.insert(users).values(values).onDuplicateKeyUpdate({ set: updateSet });
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);
  return result[0];
}

export function redactSensitiveContent(value: string): string {
  return value
    .replace(/([?&](?:token|secret|key|code|otp|password|pin|cvv)=)[^&#\s]+/gi, "$1[redacted]")
    .replace(/\b((?:one[- ]time\s+)?(?:password|passcode|pin|cvv|otp|verification\s+code|security\s+code))\s+(?:is\s+)?\d{4,8}\b/gi, "$1: [redacted]")
    .replace(/\b(password)\s+is\s+(?!\[redacted\])([^\s,;]+)/gi, "$1: [redacted]")
    .replace(/\b((?:one[- ]time\s+)?(?:password|passcode|pin|cvv|otp|verification\s+code|security\s+code|api[- ]?key|token))\s*[:=]\s*(?!\[redacted\])([^\s,;]+)/gi, "$1: [redacted]")
    .replace(/\b((?:credit|debit)?\s*card(?:\s+number)?)\s*[:=]?\s*(\d[\d\s-]{11,}\d)\b/gi, "$1: [redacted]");
}

export async function saveAnalysis(row: InsertAnalysisHistory) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  const safeContent = redactSensitiveContent(row.content);
  const safePreview = redactSensitiveContent(row.preview);
  const result = await db.insert(analysisHistory).values({ ...row, content: safeContent, preview: safePreview });
  return Number(result[0].insertId);
}

function parseJson<T>(value: string, fallback: T): T { try { return JSON.parse(value) as T; } catch { return fallback; } }

export async function listAnalyses(userId: number, options?: { search?: string; riskLevel?: string; inputType?: string; sort?: "newest" | "oldest" }) {
  const db = await getDb();
  if (!db) return [];
  const conditions = [eq(analysisHistory.userId, userId)];
  if (options?.search) { const search = `%${options.search.slice(0, 80)}%`; conditions.push(or(like(analysisHistory.preview, search), like(analysisHistory.content, search))!); }
  if (options?.riskLevel && ["LOW", "MEDIUM", "HIGH", "CRITICAL"].includes(options.riskLevel)) conditions.push(eq(analysisHistory.riskLevel, options.riskLevel as "LOW" | "MEDIUM" | "HIGH" | "CRITICAL"));
  if (options?.inputType && ["message", "url", "qr"].includes(options.inputType)) conditions.push(eq(analysisHistory.inputType, options.inputType as "message" | "url" | "qr"));
  const oldestFirst = options?.sort === "oldest";
  const rows = await db.select().from(analysisHistory).where(and(...conditions)).orderBy(oldestFirst ? asc(analysisHistory.createdAt) : desc(analysisHistory.createdAt), oldestFirst ? asc(analysisHistory.id) : desc(analysisHistory.id)).limit(100);
  return rows.map(row => ({ ...row, signals: parseJson(row.signalsJson, []), suspiciousEntities: parseJson(row.entitiesJson, { urls: [], phoneNumbers: [], emailAddresses: [], phrases: [] }) }));
}

export async function getAnalysisStats(userId: number) {
  const db = await getDb();
  if (!db) return { analyzed: 0, threats: 0, highRisk: 0, safe: 0 };
  const rows = await db.select({ riskScore: analysisHistory.riskScore }).from(analysisHistory).where(eq(analysisHistory.userId, userId));
  return {
    analyzed: rows.length,
    threats: rows.filter(row => row.riskScore >= 50).length,
    highRisk: rows.filter(row => row.riskScore >= 75).length,
    safe: rows.filter(row => row.riskScore < 25).length,
  };
}

export async function clearAnalyses(userId: number) {
  const db = await getDb();
  if (!db) throw new Error("Database unavailable");
  await db.delete(analysisHistory).where(eq(analysisHistory.userId, userId));
}
