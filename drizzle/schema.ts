import { int, mysqlEnum, mysqlTable, text, timestamp, varchar } from "drizzle-orm/mysql-core";

export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export const analysisHistory = mysqlTable("analysis_history", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  inputType: mysqlEnum("inputType", ["message", "url", "qr"]).notNull(),
  content: text("content").notNull(),
  preview: varchar("preview", { length: 240 }).notNull(),
  riskScore: int("riskScore").notNull(),
  riskLevel: mysqlEnum("riskLevel", ["LOW", "MEDIUM", "HIGH", "CRITICAL"]).notNull(),
  category: varchar("category", { length: 160 }).notNull(),
  confidence: int("confidence").notNull(),
  signalsJson: text("signalsJson").notNull(),
  entitiesJson: text("entitiesJson").notNull(),
  explanation: text("explanation").notNull(),
  recommendedAction: text("recommendedAction").notNull(),
  analysisMethod: mysqlEnum("analysisMethod", ["RULE_ENGINE", "AI_PLUS_RULES"]).default("RULE_ENGINE").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;
export type AnalysisHistory = typeof analysisHistory.$inferSelect;
export type InsertAnalysisHistory = typeof analysisHistory.$inferInsert;
