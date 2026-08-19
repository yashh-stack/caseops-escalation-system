import { TRPCError } from "@trpc/server";
import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { createHash, randomUUID } from "node:crypto";
import { z } from "zod";
import {
  cases,
  claims,
  claimEvidence,
  deadlines,
  evidence,
  lanes,
  packets,
  receipts,
  safetyFindings,
} from "../../drizzle/schema";
import {
  findSafetyRisks,
  nonActionPacketCanBeCreated,
  packetCanExport,
  seriousClaimCanBeSaved,
} from "../caseRules";
import { getDb } from "../db";
import { protectedProcedure, router } from "../_core/trpc";
import { storagePut } from "../storage";

const laneValues = ["account_safety", "criminal_investigation", "government_identity", "financial_remediation", "non_action_governance"] as const;
const classifications = ["fact", "provider_confirmed", "victim_observation", "hypothesis"] as const;
const severities = ["routine", "material", "serious"] as const;

const laneSeeds = [
  { key: "account_safety", label: "Account Safety", owner: "Platform account-security owner", threshold: 1 },
  { key: "criminal_investigation", label: "Criminal Investigation", owner: "NCRP / Jaipur Cyber Crime Police Station", threshold: 3 },
  { key: "government_identity", label: "Government Identity Services", owner: "Rajasthan SSO / DoIT&C / UIDAI / EPFO", threshold: 2 },
  { key: "financial_remediation", label: "Financial Remediation", owner: "Bank / SBI Card / RBI CMS", threshold: 2 },
  { key: "non_action_governance", label: "Non-Action Governance", owner: "Sampark / RTI / DLSA", threshold: 2 },
] as const;

async function requireDb() {
  const db = await getDb();
  if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "CaseOps database is unavailable." });
  return db;
}

async function ensureCase(userId: number) {
  const db = await requireDb();
  const existing = await db.select().from(cases).where(eq(cases.userId, userId)).orderBy(desc(cases.updatedAt)).limit(1);
  if (existing[0]) return existing[0];
  const result = await db.insert(cases).values({ userId, title: "My protected case", status: "active" });
  const caseId = Number(result[0].insertId);
  await db.insert(lanes).values(laneSeeds.map(seed => ({
    caseId,
    laneKey: seed.key,
    label: seed.label,
    owner: seed.owner,
    evidenceThreshold: seed.threshold,
    status: "not_started" as const,
  })));
  const created = await db.select().from(cases).where(eq(cases.id, caseId)).limit(1);
  return created[0]!;
}

async function ownedCase(userId: number) {
  return ensureCase(userId);
}

async function ownedPacket(userId: number, packetId: number) {
  const db = await requireDb();
  const row = await db.select({ packet: packets, case: cases })
    .from(packets).innerJoin(cases, eq(packets.caseId, cases.id))
    .where(and(eq(packets.id, packetId), eq(cases.userId, userId))).limit(1);
  if (!row[0]) throw new TRPCError({ code: "NOT_FOUND", message: "Packet not found." });
  return row[0].packet;
}

function formatPacketBrief(input: {
  recipient: string;
  laneLabel: string;
  claims: Array<{ body: string; classification: string; severity: string; evidenceCodes: string[] }>;
}) {
  const claimsText = input.claims.length
    ? input.claims.map((claim, index) => `${index + 1}. [${claim.classification.replaceAll("_", " ")}; ${claim.severity}] ${claim.body}${claim.evidenceCodes.length ? ` (Exhibits: ${claim.evidenceCodes.join(", ")})` : ""}`).join("\n")
    : "No claims have been added for this lane.";
  return `CASEOPS — REVIEW DRAFT\n\nRecipient: ${input.recipient}\nLane: ${input.laneLabel}\n\nPurpose\nThis draft requests a documented review and the specific action within the recipient’s authority. It distinguishes verified records from victim observations and hypotheses.\n\nClaims and exhibits\n${claimsText}\n\nRequested action\nPlease acknowledge receipt, preserve relevant records within your retention policy, identify the responsible owner, and provide a written status and next action date.\n\nSafety statement\nThis packet is prepared for review only. Do not submit until the approval record for this packet version is complete.`;
}

export const caseRouter = router({
  dashboard: protectedProcedure.query(async ({ ctx }) => {
    const db = await requireDb();
    const activeCase = await ownedCase(ctx.user.id);
    const [laneRows, evidenceRows, claimRows, deadlineRows, receiptRows] = await Promise.all([
      db.select().from(lanes).where(eq(lanes.caseId, activeCase.id)).orderBy(asc(lanes.id)),
      db.select().from(evidence).where(eq(evidence.caseId, activeCase.id)),
      db.select().from(claims).where(eq(claims.caseId, activeCase.id)),
      db.select().from(deadlines).where(and(eq(deadlines.caseId, activeCase.id), eq(deadlines.status, "open"))).orderBy(asc(deadlines.dueAt)),
      db.select().from(receipts).where(eq(receipts.caseId, activeCase.id)),
    ]);
    const today = new Date();
    const missingEvidence = claimRows.filter(claim => claim.severity === "serious" && claim.status === "needs_evidence").length;
    const overdue = deadlineRows.filter(item => item.dueAt < today).length;
    const nonResponse = receiptRows.filter(item => item.status === "no_response" || (item.responseDueAt && item.responseDueAt < today && item.status !== "closed")).length;
    const firstLane = laneRows.find(lane => lane.status === "not_started") ?? laneRows.find(lane => lane.status !== "resolved");
    const recommendation = missingEvidence > 0
      ? "Attach an exhibit to each serious claim before creating any packet."
      : overdue > 0
        ? "Review the earliest overdue deadline and prepare one evidence-backed follow-up."
        : nonResponse > 0
          ? "Open the Non-Action lane and assemble the receipt-backed escalation record."
          : firstLane
            ? `Start ${firstLane.label}: add the first verified evidence item.`
            : "Review your case health and close any resolved lanes.";
    return { activeCase, lanes: laneRows, evidenceCount: evidenceRows.length, missingEvidence, overdue, nonResponse, deadlines: deadlineRows, recommendation };
  }),

  lanes: protectedProcedure.query(async ({ ctx }) => {
    const db = await requireDb();
    const activeCase = await ownedCase(ctx.user.id);
    return db.select().from(lanes).where(eq(lanes.caseId, activeCase.id)).orderBy(asc(lanes.id));
  }),

  updateLane: protectedProcedure.input(z.object({ id: z.number(), status: z.enum(["not_started", "collecting", "ready", "submitted", "monitoring", "resolved"]), owner: z.string().min(3).max(255) })).mutation(async ({ ctx, input }) => {
    const db = await requireDb();
    const activeCase = await ownedCase(ctx.user.id);
    const found = await db.select().from(lanes).where(and(eq(lanes.id, input.id), eq(lanes.caseId, activeCase.id))).limit(1);
    if (!found[0]) throw new TRPCError({ code: "NOT_FOUND" });
    await db.update(lanes).set({ status: input.status, owner: input.owner }).where(eq(lanes.id, input.id));
    return { success: true };
  }),

  evidence: router({
    list: protectedProcedure.query(async ({ ctx }) => {
      const db = await requireDb();
      const activeCase = await ownedCase(ctx.user.id);
      return db.select().from(evidence).where(eq(evidence.caseId, activeCase.id)).orderBy(desc(evidence.createdAt));
    }),
    upload: protectedProcedure.input(z.object({
      fileName: z.string().min(1).max(160), mimeType: z.string().min(1).max(120), dataBase64: z.string().min(1).max(14_000_000),
      source: z.string().min(2).max(160), capturedAt: z.coerce.date().optional(), description: z.string().min(3).max(2000),
      classification: z.enum(classifications), accessRestriction: z.enum(["standard", "restricted", "private"]),
      encryption: z.object({ version: z.literal("caseops-aes-gcm-1"), saltBase64: z.string().min(20).max(128), ivBase64: z.string().min(12).max(64), plaintextSha256: z.string().regex(/^[a-f0-9]{64}$/), kdfIterations: z.number().int().min(100_000).max(1_000_000) }).optional(),
    })).mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      const activeCase = await ownedCase(ctx.user.id);
      const raw = Buffer.from(input.dataBase64, "base64");
      if (raw.length > 10 * 1024 * 1024) throw new TRPCError({ code: "PAYLOAD_TOO_LARGE", message: "Files must be 10 MB or smaller." });
      const sha256 = createHash("sha256").update(raw).digest("hex");
      const safeName = input.fileName.replace(/[^a-zA-Z0-9._-]/g, "_");
      const code = `EV-${randomUUID().slice(0, 8).toUpperCase()}`;
      const upload = await storagePut(`caseops/${ctx.user.id}/${activeCase.id}/${code}_${safeName}`, raw, input.mimeType);
      await db.insert(evidence).values({
        caseId: activeCase.id, userId: ctx.user.id, evidenceCode: code, fileName: input.fileName, storageKey: upload.key, storageUrl: upload.url,
        sha256, source: input.source, capturedAt: input.capturedAt, description: input.description, classification: input.classification,
        accessRestriction: input.accessRestriction, mimeType: input.mimeType, sizeBytes: raw.length,
        isEncrypted: Boolean(input.encryption), encryptionVersion: input.encryption?.version, encryptionSalt: input.encryption?.saltBase64,
        encryptionIv: input.encryption?.ivBase64, plaintextSha256: input.encryption?.plaintextSha256, kdfIterations: input.encryption?.kdfIterations,
      });
      return { success: true, evidenceCode: code, sha256 };
    }),
  }),

  claims: router({
    list: protectedProcedure.query(async ({ ctx }) => {
      const db = await requireDb();
      const activeCase = await ownedCase(ctx.user.id);
      const claimRows = await db.select().from(claims).where(eq(claims.caseId, activeCase.id)).orderBy(desc(claims.updatedAt));
      const links = claimRows.length ? await db.select().from(claimEvidence).where(inArray(claimEvidence.claimId, claimRows.map(item => item.id))) : [];
      const evidenceRows = links.length ? await db.select().from(evidence).where(inArray(evidence.id, links.map(item => item.evidenceId))) : [];
      return claimRows.map(claim => ({ ...claim, evidence: links.filter(link => link.claimId === claim.id).map(link => evidenceRows.find(item => item.id === link.evidenceId)).filter(Boolean) }));
    }),
    create: protectedProcedure.input(z.object({ laneId: z.number().optional(), body: z.string().min(8).max(3000), classification: z.enum(classifications), severity: z.enum(severities), evidenceIds: z.array(z.number()).max(20), conflictNote: z.string().max(600).optional() })).mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      const activeCase = await ownedCase(ctx.user.id);
      if (!seriousClaimCanBeSaved(input.severity, input.evidenceIds)) throw new TRPCError({ code: "BAD_REQUEST", message: "A serious claim requires at least one supporting exhibit." });
      if (input.laneId) {
        const lane = await db.select().from(lanes).where(and(eq(lanes.id, input.laneId), eq(lanes.caseId, activeCase.id))).limit(1);
        if (!lane[0]) throw new TRPCError({ code: "NOT_FOUND", message: "Lane not found." });
      }
      if (input.evidenceIds.length) {
        const ownedEvidence = await db.select().from(evidence).where(and(eq(evidence.caseId, activeCase.id), inArray(evidence.id, input.evidenceIds)));
        if (ownedEvidence.length !== input.evidenceIds.length) throw new TRPCError({ code: "FORBIDDEN", message: "One or more exhibits are not available in this case." });
      }
      const result = await db.insert(claims).values({ caseId: activeCase.id, laneId: input.laneId, body: input.body, classification: input.classification, severity: input.severity, status: input.severity === "serious" ? "supported" : "draft", conflictNote: input.conflictNote });
      const claimId = Number(result[0].insertId);
      if (input.evidenceIds.length) await db.insert(claimEvidence).values(input.evidenceIds.map(evidenceId => ({ claimId, evidenceId })));
      return { success: true, claimId };
    }),
  }),

  packets: router({
    list: protectedProcedure.query(async ({ ctx }) => {
      const db = await requireDb();
      const activeCase = await ownedCase(ctx.user.id);
      return db.select().from(packets).where(eq(packets.caseId, activeCase.id)).orderBy(desc(packets.updatedAt));
    }),
    createDraft: protectedProcedure.input(z.object({ laneId: z.number(), recipient: z.string().min(3).max(240) })).mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      const activeCase = await ownedCase(ctx.user.id);
      const lane = await db.select().from(lanes).where(and(eq(lanes.id, input.laneId), eq(lanes.caseId, activeCase.id))).limit(1);
      if (!lane[0]) throw new TRPCError({ code: "NOT_FOUND", message: "Lane not found." });
      const laneClaims = await db.select().from(claims).where(and(eq(claims.caseId, activeCase.id), eq(claims.laneId, input.laneId)));
      const seriousUnsupported = laneClaims.filter(claim => claim.severity === "serious" && claim.status === "needs_evidence");
      if (seriousUnsupported.length) throw new TRPCError({ code: "BAD_REQUEST", message: "Packet blocked: serious claims need supporting exhibits." });
      const links = laneClaims.length ? await db.select().from(claimEvidence).where(inArray(claimEvidence.claimId, laneClaims.map(item => item.id))) : [];
      const linkedEvidence = links.length ? await db.select().from(evidence).where(inArray(evidence.id, links.map(link => link.evidenceId))) : [];
      const brief = formatPacketBrief({ recipient: input.recipient, laneLabel: lane[0].label, claims: laneClaims.map(claim => ({ ...claim, evidenceCodes: links.filter(link => link.claimId === claim.id).map(link => linkedEvidence.find(item => item.id === link.evidenceId)?.evidenceCode).filter(Boolean) as string[] })) });
      const findings = [
        ...findSafetyRisks(brief),
        ...linkedEvidence.flatMap(item => [
          ...findSafetyRisks(`${item.fileName}\n${item.description}`),
          ...(item.accessRestriction === "private" ? [{ type: "private image" as const, severity: "blocking" as const, snippet: `${item.evidenceCode} is marked private` }] : []),
        ]),
      ];
      const result = await db.insert(packets).values({ caseId: activeCase.id, laneId: input.laneId, recipient: input.recipient, status: findings.length ? "blocked" : "ready_for_review", version: 1, brief, redactionAcknowledged: false, explicitSafetyOverride: false, blockedReason: findings.length ? "Safety Guard found sensitive content." : null });
      const packetId = Number(result[0].insertId);
      if (findings.length) await db.insert(safetyFindings).values(findings.map(finding => ({ packetId, findingType: finding.type, snippet: finding.snippet, severity: finding.severity, status: "open" as const })));
      return { success: true, packetId, findings };
    }),
    findings: protectedProcedure.input(z.object({ packetId: z.number() })).query(async ({ ctx, input }) => {
      const db = await requireDb();
      await ownedPacket(ctx.user.id, input.packetId);
      return db.select().from(safetyFindings).where(eq(safetyFindings.packetId, input.packetId));
    }),
    acknowledgeRedaction: protectedProcedure.input(z.object({ packetId: z.number() })).mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      await ownedPacket(ctx.user.id, input.packetId);
      await db.update(packets).set({ redactionAcknowledged: true }).where(eq(packets.id, input.packetId));
      return { success: true };
    }),
    overrideSafety: protectedProcedure.input(z.object({ packetId: z.number(), statement: z.literal("I UNDERSTAND THE SENSITIVE DATA RISK") })).mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      await ownedPacket(ctx.user.id, input.packetId);
      await db.update(packets).set({ explicitSafetyOverride: true, status: "ready_for_review", blockedReason: null }).where(eq(packets.id, input.packetId));
      await db.update(safetyFindings).set({ status: "overridden", overrideAt: new Date(), overrideByUserId: ctx.user.id }).where(eq(safetyFindings.packetId, input.packetId));
      return { success: true };
    }),
    approve: protectedProcedure.input(z.object({ packetId: z.number(), version: z.number() })).mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      const packet = await ownedPacket(ctx.user.id, input.packetId);
      if (packet.version !== input.version) throw new TRPCError({ code: "CONFLICT", message: "This packet changed. Review the current version before approval." });
      if (!packet.redactionAcknowledged) throw new TRPCError({ code: "BAD_REQUEST", message: "Complete the redaction checklist before approval." });
      const openFindings = await db.select().from(safetyFindings).where(and(eq(safetyFindings.packetId, packet.id), eq(safetyFindings.status, "open")));
      if (openFindings.length) throw new TRPCError({ code: "BAD_REQUEST", message: "Safety Guard blocks approval until you explicitly override the listed risks." });
      await db.update(packets).set({ status: "approved", approvedAt: new Date(), approvedByUserId: ctx.user.id, approvedVersion: packet.version }).where(eq(packets.id, packet.id));
      return { success: true };
    }),
    export: protectedProcedure.input(z.object({ packetId: z.number() })).mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      const packet = await ownedPacket(ctx.user.id, input.packetId);
      const openFindings = await db.select().from(safetyFindings).where(and(eq(safetyFindings.packetId, packet.id), eq(safetyFindings.status, "open")));
      if (!packetCanExport({ status: packet.status, approvedVersion: packet.approvedVersion, version: packet.version, blockingFindings: openFindings.length, explicitOverride: packet.explicitSafetyOverride })) throw new TRPCError({ code: "FORBIDDEN", message: "Export blocked. A logged approval for this exact version is required." });
      const laneClaims = await db.select().from(claims).where(and(eq(claims.caseId, packet.caseId), eq(claims.laneId, packet.laneId)));
      const links = laneClaims.length ? await db.select().from(claimEvidence).where(inArray(claimEvidence.claimId, laneClaims.map(item => item.id))) : [];
      const exhibits = links.length ? await db.select().from(evidence).where(inArray(evidence.id, links.map(item => item.evidenceId))) : [];
      const manifest = exhibits.map(item => `- ${item.evidenceCode} | ${item.fileName} | SHA-256: ${item.sha256} | Access: ${item.accessRestriction}`).join("\n") || "- No exhibit was linked to this lane at export time.";
      const content = `${packet.brief}\n\nEXHIBIT BUNDLE MANIFEST — PACKET VERSION ${packet.version}\n${manifest}\n\nREDACTION RECORD\nRedaction checklist acknowledged: ${packet.redactionAcknowledged ? "Yes" : "No"}\nSafety override recorded: ${packet.explicitSafetyOverride ? "Yes" : "No"}\nApproved version: ${packet.approvedVersion ?? "None"}\nExported at: ${new Date().toISOString()}`;
      await db.update(packets).set({ status: "exported", exportedAt: new Date() }).where(eq(packets.id, packet.id));
      return { success: true, fileName: `caseops-packet-v${packet.version}-bundle.md`, content, exhibits: exhibits.map(item => ({ evidenceCode: item.evidenceCode, fileName: item.fileName, sha256: item.sha256, storageUrl: item.storageUrl })) };
    }),
  }),

  receipts: router({
    list: protectedProcedure.query(async ({ ctx }) => {
      const db = await requireDb();
      const activeCase = await ownedCase(ctx.user.id);
      return db.select().from(receipts).where(eq(receipts.caseId, activeCase.id)).orderBy(desc(receipts.submittedAt));
    }),
    create: protectedProcedure.input(z.object({ laneId: z.number().optional(), authority: z.string().min(3).max(255), referenceNumber: z.string().min(3).max(160), submittedAt: z.coerce.date(), responseDueAt: z.coerce.date().optional(), slaTemplate: z.string().min(2).max(80).optional(), slaDays: z.number().int().min(1).max(365).optional(), slaSource: z.string().min(2).max(500).optional(), status: z.enum(["submitted", "assigned", "pending", "closed", "no_response"]), notes: z.string().max(1200).optional() })).mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      const activeCase = await ownedCase(ctx.user.id);
      const responseDueAt = input.responseDueAt ?? (input.slaDays ? new Date(input.submittedAt.getTime() + input.slaDays * 86_400_000) : undefined);
      await db.insert(receipts).values({ caseId: activeCase.id, laneId: input.laneId, authority: input.authority, referenceNumber: input.referenceNumber, submittedAt: input.submittedAt, responseDueAt, slaTemplate: input.slaTemplate, slaDays: input.slaDays, slaSource: input.slaSource, status: input.status, notes: input.notes });
      if (responseDueAt) {
        await db.insert(deadlines).values({ caseId: activeCase.id, laneId: input.laneId, title: `Review response: ${input.authority} (${input.referenceNumber})`, dueAt: responseDueAt, type: "follow_up", status: "open" });
      }
      return { success: true };
    }),
    createNonActionPacket: protectedProcedure.input(z.object({ receiptId: z.number() })).mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      const activeCase = await ownedCase(ctx.user.id);
      const receipt = await db.select().from(receipts).where(and(eq(receipts.id, input.receiptId), eq(receipts.caseId, activeCase.id))).limit(1);
      if (!receipt[0]) throw new TRPCError({ code: "NOT_FOUND", message: "Receipt not found." });
      const item = receipt[0];
      if (!nonActionPacketCanBeCreated({ status: item.status, responseDueAt: item.responseDueAt, now: new Date() })) throw new TRPCError({ code: "BAD_REQUEST", message: "Escalation is blocked until this receipt is marked no-response or its documented response date has passed." });
      const nonActionLane = await db.select().from(lanes).where(and(eq(lanes.caseId, activeCase.id), eq(lanes.laneKey, "non_action_governance"))).limit(1);
      if (!nonActionLane[0]) throw new TRPCError({ code: "NOT_FOUND", message: "Non-Action Governance lane is unavailable." });
      const brief = `CASEOPS — NON-ACTION ESCALATION REVIEW DRAFT\n\nPrior authority: ${item.authority}\nReference: ${item.referenceNumber}\nSubmitted: ${item.submittedAt.toISOString()}\nDocumented response due: ${item.responseDueAt?.toISOString() ?? "Not recorded"}\nCurrent status: ${item.status}\n\nNon-action record\nThe prior receipt and status record are preserved in CaseOps. This draft requests a written update, responsible owner, record-preservation confirmation, and next action date. It does not assert wrongdoing or replace any statutory legal remedy.\n\nRequested action\nPlease review the receipt-backed non-action record and provide a reasoned written status.\n\nSafety statement\nReview and approve this draft before export.`;
      const result = await db.insert(packets).values({ caseId: activeCase.id, laneId: nonActionLane[0].id, recipient: `${item.authority} — escalation review`, status: "ready_for_review", version: 1, brief, redactionAcknowledged: false, explicitSafetyOverride: false });
      return { success: true, packetId: Number(result[0].insertId) };
    }),
  }),

  deadlines: router({
    list: protectedProcedure.query(async ({ ctx }) => {
      const db = await requireDb();
      const activeCase = await ownedCase(ctx.user.id);
      return db.select().from(deadlines).where(eq(deadlines.caseId, activeCase.id)).orderBy(asc(deadlines.dueAt));
    }),
    updateStatus: protectedProcedure.input(z.object({ id: z.number(), status: z.enum(["open", "done", "dismissed"]) })).mutation(async ({ ctx, input }) => {
      const db = await requireDb();
      const activeCase = await ownedCase(ctx.user.id);
      const row = await db.select().from(deadlines).where(and(eq(deadlines.id, input.id), eq(deadlines.caseId, activeCase.id))).limit(1);
      if (!row[0]) throw new TRPCError({ code: "NOT_FOUND", message: "Deadline not found." });
      await db.update(deadlines).set({ status: input.status }).where(eq(deadlines.id, input.id));
      return { success: true };
    }),
  }),

  performanceSnapshot: protectedProcedure.query(async ({ ctx }) => {
    const db = await requireDb();
    const activeCase = await ownedCase(ctx.user.id);
    const startedAt = performance.now();
    const rows = await db.select({ id: evidence.id, evidenceCode: evidence.evidenceCode, fileName: evidence.fileName, sha256: evidence.sha256, sizeBytes: evidence.sizeBytes, isEncrypted: evidence.isEncrypted, createdAt: evidence.createdAt }).from(evidence).where(eq(evidence.caseId, activeCase.id)).orderBy(desc(evidence.createdAt));
    const caseListMs = Math.round((performance.now() - startedAt) * 100) / 100;
    const metadataPayloadBytes = Buffer.byteLength(JSON.stringify(rows), "utf8");
    return { caseListMs, metadataPayloadBytes, metadataRows: rows.length, measuredAt: new Date() };
  }),

  timeline: protectedProcedure.query(async ({ ctx }) => {
    const db = await requireDb();
    const activeCase = await ownedCase(ctx.user.id);
    const [evidenceRows, claimRows, packetRows, receiptRows] = await Promise.all([
      db.select().from(evidence).where(eq(evidence.caseId, activeCase.id)),
      db.select().from(claims).where(eq(claims.caseId, activeCase.id)),
      db.select().from(packets).where(eq(packets.caseId, activeCase.id)),
      db.select().from(receipts).where(eq(receipts.caseId, activeCase.id)),
    ]);
    const links = claimRows.length ? await db.select().from(claimEvidence).where(inArray(claimEvidence.claimId, claimRows.map(item => item.id))) : [];
    const exhibits = links.length ? await db.select().from(evidence).where(inArray(evidence.id, links.map(item => item.evidenceId))) : [];
    return [
      ...evidenceRows.map(item => ({ id: `e-${item.id}`, kind: "Evidence", title: `${item.evidenceCode} · ${item.fileName}`, detail: item.classification.replaceAll("_", " "), at: item.capturedAt ?? item.createdAt })),
      ...claimRows.map(item => {
        const codes = links.filter(link => link.claimId === item.id).map(link => exhibits.find(exhibit => exhibit.id === link.evidenceId)?.evidenceCode).filter(Boolean).join(", ");
        return { id: `c-${item.id}`, kind: "Claim", title: item.body, detail: `${item.classification.replaceAll("_", " ")} · ${item.severity}${codes ? ` · Exhibits: ${codes}` : " · No exhibit"}${item.conflictNote ? " · Conflict flag" : ""}`, at: item.createdAt };
      }),
      ...packetRows.map(item => ({ id: `p-${item.id}`, kind: "Packet", title: `${item.recipient} · v${item.version}`, detail: item.status.replaceAll("_", " "), at: item.updatedAt })),
      ...receiptRows.map(item => ({ id: `r-${item.id}`, kind: "Receipt", title: `${item.authority} · ${item.referenceNumber}`, detail: item.status.replaceAll("_", " "), at: item.submittedAt })),
    ].sort((a, b) => b.at.getTime() - a.at.getTime());
  }),
});
