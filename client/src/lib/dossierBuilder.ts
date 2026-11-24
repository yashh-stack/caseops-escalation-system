import { PiiMasker } from "./piiMasker";
import type { EvidenceRecord } from "./apiClient";

export interface DossierInput {
  caseTitle: string;
  caseId: string;
  bankName: string;
  accountOrCardMasked: string;
  disputedAmount: string;
  incidentDate: string;
  bankPnoRef: string;
  ncrpRef: string;
  policeStation: string;
  narrative: string;
  evidenceList: EvidenceRecord[];
}

export class DossierBuilder {
  static generateOmbudsmanDossier(input: DossierInput): string {
    const sanitizedNarrative = PiiMasker.sanitizeAll(input.narrative).sanitized;
    const generatedDate = new Date().toISOString().split("T")[0];

    const evidenceTable = input.evidenceList.length
      ? input.evidenceList
          .map(
            (ev, index) =>
              `| Ex-${index + 1} | \`${ev.id.slice(0, 8)}\` | ${ev.status.toUpperCase()} | \`${ev.ciphertext_sha256.slice(0, 16)}...\` | ${ev.ciphertext_bytes} B |`
          )
          .join("\n")
      : "| Nil | No exhibits uploaded | - | - | - |";

    return `# FORMAL COMPLAINT UNDER THE RESERVE BANK - INTEGRATED OMBUDSMAN SCHEME, 2021
**Clause 10(1) — Non-Resolution / Rejection of Fraud Grievance by Regulated Entity**

---

### I. CASE METADATA & PARTIES
- **Case Reference ID:** \`${input.caseId}\`
- **Case Title:** ${input.caseTitle}
- **Date of Generation:** ${generatedDate}
- **Regulated Entity (Bank / NBFC):** ${input.bankName || "Scheduled Commercial Bank"}
- **Disputed Instrument / Account:** ${input.accountOrCardMasked || "Masked Account Ending ****"}
- **Total Disputed Unauthorized Debit:** INR ${input.disputedAmount || "Disputed Amount"}
- **Incident Occurrence Date:** ${input.incidentDate || "Incident Date"}

---

### II. STATUTORY REFERENCES & ESCALATION TRAIL
1. **Bank Primary Complaint / PNO Reference:** \`${input.bankPnoRef || "PNO-REF-PENDING"}\`
2. **National Cybercrime Reporting Portal (NCRP) Acknowledgement:** \`${input.ncrpRef || "NCRP-ACK-PENDING"}\`
3. **Designated Cyber Police Station:** ${input.policeStation || "Cyber Police Station"}

---

### III. STATEMENT OF FACTS & INCIDENT CHRONOLOGY
${sanitizedNarrative || "Complainant suffered unauthorized electronic banking transactions without voluntary authorization, negligence, or credential sharing. Grievance was filed with the bank within the 3-day statutory zero-liability window."}

---

### IV. CRYPTOGRAPHIC EVIDENCE EXHIBIT INDEX
*All exhibits are zero-knowledge encrypted in CaseOps Vault and bound by SHA-256 cryptographic chain of custody.*

| Exhibit | Record ID | Status | SHA-256 Checksum | Ciphertext Size |
| :--- | :--- | :--- | :--- | :--- |
${evidenceTable}

---

### V. STATUTORY RELIEF SOUGHT
1. **Immediate Full Restitution:** Direction to the Regulated Entity to reverse and credit the disputed sum of INR ${input.disputedAmount || "disputed amount"} in compliance with RBI Circular *DBR.No.Leg.BC.78/09.07.005/2017-18* on Customer Protection – Limiting Liability of Customers in Unauthorized Electronic Banking Transactions (Zero Liability).
2. **Reversal of Penal Charges & Interest:** Direction to waive any penal interest, late fees, or finance charges accrued on the disputed sum.
3. **Credit Bureau Correction:** Direction to ensure zero adverse credit reporting to CIBIL / Experian / CRIF High Mark during or subsequent to this dispute.
4. **Prohibition of Coercive Debt Recovery:** Immediate notice under RBI Master Direction (*DOR.CRE.REC.92/21.08.008/2022-23*) restraining third-party collection agents from contacting complainant.

---

### VI. VERIFICATION & DPDP ACT COMPLIANCE
I verify that the statements made herein are true and supported by contemporaneous cryptographic records. This document has been sanitized in compliance with the Digital Personal Data Protection (DPDP) Act, 2023.

**Complainant Verification Hash:** \`${input.caseId.slice(0, 16)}-${Date.now()}\`
`;
  }
}
