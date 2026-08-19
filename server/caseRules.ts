export type ClaimSeverity = "routine" | "material" | "serious";

export function seriousClaimCanBeSaved(
  severity: ClaimSeverity,
  evidenceIds: number[],
): boolean {
  return severity !== "serious" || evidenceIds.length > 0;
}

export type SafetyFinding = {
  type: "Aadhaar" | "PAN" | "password" | "recovery code" | "token or API key" | "private image";
  severity: "blocking";
  snippet: string;
};

const patterns: Array<{ type: SafetyFinding["type"]; pattern: RegExp }> = [
  { type: "Aadhaar", pattern: /\b\d{4}[ -]?\d{4}[ -]?\d{4}\b/g },
  { type: "PAN", pattern: /\b[A-Z]{5}\d{4}[A-Z]\b/gi },
  { type: "password", pattern: /\b(password|passcode)\s*[:=]\s*\S+/gi },
  { type: "recovery code", pattern: /\b(recovery|backup)\s*code\s*[:=]\s*\S+/gi },
  { type: "token or API key", pattern: /\b(AIza[\w-]{20,}|gh[pousr]_[\w-]{20,}|eyJ[\w-]{20,}|sk-[\w-]{16,})\b/g },
  { type: "private image", pattern: /\b(private|intimate|personal)\s+(photos?|images?)\b/gi },
];

export function findSafetyRisks(content: string): SafetyFinding[] {
  const findings: SafetyFinding[] = [];
  for (const { type, pattern } of patterns) {
    pattern.lastIndex = 0;
    const match = pattern.exec(content);
    if (match?.[0]) {
      findings.push({
        type,
        severity: "blocking",
        snippet: match[0].slice(0, 24) + (match[0].length > 24 ? "…" : ""),
      });
    }
  }
  return findings;
}

export function packetCanExport(input: {
  status: "draft" | "blocked" | "ready_for_review" | "approved" | "exported";
  approvedVersion: number | null;
  version: number;
  blockingFindings: number;
  explicitOverride: boolean;
}): boolean {
  return (
    input.status === "approved" &&
    input.approvedVersion === input.version &&
    (input.blockingFindings === 0 || input.explicitOverride)
  );
}

export function nonActionPacketCanBeCreated(input: {
  status: "submitted" | "assigned" | "pending" | "closed" | "no_response";
  responseDueAt?: Date | null;
  now: Date;
}): boolean {
  return input.status === "no_response" || Boolean(input.responseDueAt && input.responseDueAt < input.now && input.status !== "closed");
}
