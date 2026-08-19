import { boolean, int, mysqlEnum, mysqlTable, text, timestamp, uniqueIndex, varchar } from "drizzle-orm/mysql-core";

/**
 * Core user table backing auth flow.
 * Extend this file with additional tables as your product grows.
 * Columns use camelCase to match both database fields and generated types.
 */
export const users = mysqlTable("users", {
  /**
   * Surrogate primary key. Auto-incremented numeric value managed by the database.
   * Use this for relations between tables.
   */
  id: int("id").autoincrement().primaryKey(),
  /** Manus OAuth identifier (openId) returned from the OAuth callback. Unique per user. */
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

export const cases = mysqlTable("cases", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull(),
  title: varchar("title", { length: 180 }).notNull(),
  status: mysqlEnum("status", ["active", "monitoring", "closed"]).notNull().default("active"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
}, table => [uniqueIndex("cases_user_idx").on(table.userId)]);

export const lanes = mysqlTable("lanes", {
  id: int("id").autoincrement().primaryKey(),
  caseId: int("caseId").notNull(),
  laneKey: mysqlEnum("laneKey", ["account_safety", "criminal_investigation", "government_identity", "financial_remediation", "non_action_governance"]).notNull(),
  label: varchar("label", { length: 120 }).notNull(),
  owner: varchar("owner", { length: 255 }).notNull(),
  status: mysqlEnum("status", ["not_started", "collecting", "ready", "submitted", "monitoring", "resolved"]).notNull().default("not_started"),
  evidenceThreshold: int("evidenceThreshold").notNull().default(1),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export const evidence = mysqlTable("evidence", {
  id: int("id").autoincrement().primaryKey(),
  caseId: int("caseId").notNull(),
  userId: int("userId").notNull(),
  evidenceCode: varchar("evidenceCode", { length: 20 }).notNull(),
  fileName: varchar("fileName", { length: 255 }).notNull(),
  storageKey: varchar("storageKey", { length: 512 }).notNull(),
  storageUrl: varchar("storageUrl", { length: 700 }).notNull(),
  sha256: varchar("sha256", { length: 64 }).notNull(),
  source: varchar("source", { length: 160 }).notNull(),
  capturedAt: timestamp("capturedAt"),
  description: text("description").notNull(),
  classification: mysqlEnum("classification", ["fact", "provider_confirmed", "victim_observation", "hypothesis"]).notNull(),
  accessRestriction: mysqlEnum("accessRestriction", ["standard", "restricted", "private"]).notNull().default("standard"),
  mimeType: varchar("mimeType", { length: 120 }).notNull(),
  sizeBytes: int("sizeBytes").notNull(),
  isEncrypted: boolean("isEncrypted").notNull().default(false),
  encryptionVersion: varchar("encryptionVersion", { length: 48 }),
  encryptionSalt: varchar("encryptionSalt", { length: 128 }),
  encryptionIv: varchar("encryptionIv", { length: 64 }),
  plaintextSha256: varchar("plaintextSha256", { length: 64 }),
  kdfIterations: int("kdfIterations"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, table => [uniqueIndex("evidence_code_idx").on(table.evidenceCode)]);

export const claims = mysqlTable("claims", {
  id: int("id").autoincrement().primaryKey(),
  caseId: int("caseId").notNull(),
  laneId: int("laneId"),
  body: text("body").notNull(),
  classification: mysqlEnum("classification", ["fact", "provider_confirmed", "victim_observation", "hypothesis"]).notNull(),
  severity: mysqlEnum("severity", ["routine", "material", "serious"]).notNull().default("routine"),
  status: mysqlEnum("status", ["draft", "supported", "needs_evidence", "conflict"]).notNull().default("draft"),
  conflictNote: text("conflictNote"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export const claimEvidence = mysqlTable("claimEvidence", {
  id: int("id").autoincrement().primaryKey(),
  claimId: int("claimId").notNull(),
  evidenceId: int("evidenceId").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export const packets = mysqlTable("packets", {
  id: int("id").autoincrement().primaryKey(),
  caseId: int("caseId").notNull(),
  laneId: int("laneId").notNull(),
  recipient: varchar("recipient", { length: 240 }).notNull(),
  status: mysqlEnum("status", ["draft", "blocked", "ready_for_review", "approved", "exported"]).notNull().default("draft"),
  version: int("version").notNull().default(1),
  brief: text("brief").notNull(),
  redactionAcknowledged: boolean("redactionAcknowledged").notNull().default(false),
  explicitSafetyOverride: boolean("explicitSafetyOverride").notNull().default(false),
  blockedReason: text("blockedReason"),
  approvedAt: timestamp("approvedAt"),
  approvedByUserId: int("approvedByUserId"),
  approvedVersion: int("approvedVersion"),
  exportedAt: timestamp("exportedAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export const safetyFindings = mysqlTable("safetyFindings", {
  id: int("id").autoincrement().primaryKey(),
  packetId: int("packetId").notNull(),
  findingType: varchar("findingType", { length: 60 }).notNull(),
  snippet: varchar("snippet", { length: 255 }).notNull(),
  severity: mysqlEnum("severity", ["blocking"]).notNull().default("blocking"),
  status: mysqlEnum("status", ["open", "overridden"]).notNull().default("open"),
  overrideAt: timestamp("overrideAt"),
  overrideByUserId: int("overrideByUserId"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export const receipts = mysqlTable("receipts", {
  id: int("id").autoincrement().primaryKey(),
  caseId: int("caseId").notNull(),
  laneId: int("laneId"),
  authority: varchar("authority", { length: 255 }).notNull(),
  referenceNumber: varchar("referenceNumber", { length: 160 }).notNull(),
  submittedAt: timestamp("submittedAt").notNull(),
  responseDueAt: timestamp("responseDueAt"),
  slaTemplate: varchar("slaTemplate", { length: 80 }),
  slaDays: int("slaDays"),
  slaSource: varchar("slaSource", { length: 500 }),
  status: mysqlEnum("status", ["submitted", "assigned", "pending", "closed", "no_response"]).notNull().default("submitted"),
  notes: text("notes"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export const deadlines = mysqlTable("deadlines", {
  id: int("id").autoincrement().primaryKey(),
  caseId: int("caseId").notNull(),
  laneId: int("laneId"),
  title: varchar("title", { length: 255 }).notNull(),
  dueAt: timestamp("dueAt").notNull(),
  type: mysqlEnum("type", ["follow_up", "escalation", "filing", "review"]).notNull().default("follow_up"),
  status: mysqlEnum("status", ["open", "done", "dismissed"]).notNull().default("open"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});
