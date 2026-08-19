import { describe, expect, it } from "vitest";
import { VAULT_KDF_ITERATIONS } from "./cryptoVault";
import { calculateSlaState, slaTemplates } from "./slaTemplates";

describe("CaseOps operational controls", () => {
  it("keeps the configured PBKDF2 work factor at or above the vault minimum", () => {
    expect(VAULT_KDF_ITERATIONS).toBeGreaterThanOrEqual(100_000);
  });

  it("distinguishes green, amber, and escalation SLA states", () => {
    const now = new Date("2026-08-18T00:00:00Z");
    expect(calculateSlaState(new Date("2026-08-23T00:00:00Z"), now)).toBe("green");
    expect(calculateSlaState(new Date("2026-08-20T00:00:00Z"), now)).toBe("amber");
    expect(calculateSlaState(new Date("2026-08-17T00:00:00Z"), now)).toBe("escalation");
  });

  it("separates verified windows from operator reminders", () => {
    expect(slaTemplates.some(template => template.id === "bank_rbi" && template.basis === "official" && template.defaultDays === 30)).toBe(true);
    expect(slaTemplates.some(template => template.id === "epfo" && template.basis === "operator_reminder")).toBe(true);
  });
});
