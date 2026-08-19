import { describe, expect, it } from "vitest";
import { getTableConfig } from "drizzle-orm/mysql-core";
import { cases } from "../drizzle/schema";
import { findSafetyRisks, nonActionPacketCanBeCreated, packetCanExport, seriousClaimCanBeSaved } from "./caseRules";

describe("CaseOps integrity rules", () => {
  it("enforces one protected case workspace per authenticated user", () => {
    const config = getTableConfig(cases);
    expect(config.indexes.some(index => index.config.name === "cases_user_idx" && index.config.unique)).toBe(true);
  });

  it("blocks a serious claim without exhibits", () => {
    expect(seriousClaimCanBeSaved("serious", [])).toBe(false);
    expect(seriousClaimCanBeSaved("serious", [4])).toBe(true);
    expect(seriousClaimCanBeSaved("material", [])).toBe(true);
  });

  it("flags sensitive data before export", () => {
    const findings = findSafetyRisks("PAN ABCDE1234F and key AIza12345678901234567890");
    expect(findings.map(finding => finding.type)).toEqual(
      expect.arrayContaining(["PAN", "token or API key"]),
    );
  });

  it("flags private-image wording in an exhibit description", () => {
    expect(findSafetyRisks("private photos in cloud storage")[0]?.type).toBe("private image");
  });

  it("requires approval for the exact current packet version", () => {
    expect(packetCanExport({ status: "approved", approvedVersion: 2, version: 3, blockingFindings: 0, explicitOverride: false })).toBe(false);
    expect(packetCanExport({ status: "approved", approvedVersion: 3, version: 3, blockingFindings: 0, explicitOverride: false })).toBe(true);
    expect(packetCanExport({ status: "approved", approvedVersion: 3, version: 3, blockingFindings: 1, explicitOverride: false })).toBe(false);
  });

  it("requires an overdue or documented no-response receipt before escalation", () => {
    const now = new Date("2026-08-18T00:00:00Z");
    expect(nonActionPacketCanBeCreated({ status: "pending", responseDueAt: new Date("2026-08-19T00:00:00Z"), now })).toBe(false);
    expect(nonActionPacketCanBeCreated({ status: "pending", responseDueAt: new Date("2026-08-17T00:00:00Z"), now })).toBe(true);
    expect(nonActionPacketCanBeCreated({ status: "no_response", now })).toBe(true);
  });
});
