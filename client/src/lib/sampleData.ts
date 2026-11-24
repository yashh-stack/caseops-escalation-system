import type { CaseRecord, EvidenceRecord, LedgerEvent } from "./apiClient";

export interface SampleCaseScenario {
  caseRecord: CaseRecord;
  evidenceList: EvidenceRecord[];
  events: LedgerEvent[];
  bankName: string;
  accountOrCardMasked: string;
  disputedAmount: string;
  incidentDate: string;
  bankPnoRef: string;
  ncrpRef: string;
  policeStation: string;
  narrative: string;
  bankFilingDate: string;
  bankIssuedRejection: boolean;
}

export const SAMPLE_SCENARIO: SampleCaseScenario = {
  caseRecord: {
    id: "case-rbi-2026-9812",
    title: "Unauthorized UPI Debits via Fraudulent Merchant Gateway",
    status: "active",
    created_at: new Date(Date.now() - 32 * 24 * 60 * 60 * 1000).toISOString(),
  },
  bankName: "HDFC Bank Ltd.",
  accountOrCardMasked: "HDFC Savings A/c ending in ******4190",
  disputedAmount: "1,45,000.00",
  incidentDate: "2026-10-20",
  bankFilingDate: new Date(Date.now() - 31 * 24 * 60 * 60 * 1000).toISOString().split("T")[0],
  bankIssuedRejection: true,
  bankPnoRef: "PNO-HDFC-2026-881239",
  ncrpRef: "327102600491823",
  policeStation: "Cyber Crime Police Station, Jaipur Commissionerate",
  narrative:
    "On 20-Oct-2026 at 14:22 IST, three successive unauthorized UPI debit transactions totaling INR 1,45,000 were executed from my account to fraudster handle 'cyberfraud-gateway@ybl'. " +
    "No OTP was shared, nor was any screen-sharing application installed. Complainant's registered phone was +91 9829012345 and PAN is ABCDE1234F. " +
    "Aadhaar card 5544 3322 1100 was on file with bank. " +
    "Immediate complaint lodged via NCRP Portal (ref: 327102600491823) and bank helpline within 45 minutes (Interaction ID: 1-948172901). " +
    "Bank issued a formal rejection letter on 28-Oct-2026 alleging customer negligence without providing IP/device forensic logs. " +
    "Hence, escalating to the RBI Integrated Ombudsman under Zero Liability guidelines.",
  evidenceList: [
    {
      id: "ev-01-bank-statement",
      case_id: "case-rbi-2026-9812",
      status: "available",
      encryption_version: "caseops-pbkdf2-aes-gcm-2",
      metadata_ciphertext_base64: "bWV0YWRhdGEtY2lwaGVydGV4dC1iYW5rLXN0YXRlbWVudA==",
      metadata_iv_base64: "aXYxMjM0NTY3ODkwMTI=",
      payload_iv_base64: "aXYxMjM0NTY3ODkwMTI=",
      salt_base64: "c2FsdDEyMzQ1Njc4OTAxMg==",
      kdf_iterations: 600000,
      ciphertext_sha256: "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
      ciphertext_bytes: 284190,
      created_at: new Date(Date.now() - 31 * 24 * 60 * 60 * 1000).toISOString(),
    },
    {
      id: "ev-02-ncrp-acknowledgement",
      case_id: "case-rbi-2026-9812",
      status: "available",
      encryption_version: "caseops-pbkdf2-aes-gcm-2",
      metadata_ciphertext_base64: "bWV0YWRhdGEtY2lwaGVydGV4dC1uY3JwLWFjaw==",
      metadata_iv_base64: "aXYxMjM0NTY3ODkwMTI=",
      payload_iv_base64: "aXYxMjM0NTY3ODkwMTI=",
      salt_base64: "c2FsdDEyMzQ1Njc4OTAxMg==",
      kdf_iterations: 600000,
      ciphertext_sha256: "7f83b1657ff1fc53b92dc18148a1d65dfc2d4b1fa3d677284addd200126d9069",
      ciphertext_bytes: 142050,
      created_at: new Date(Date.now() - 31 * 24 * 60 * 60 * 1000).toISOString(),
    },
    {
      id: "ev-03-bank-rejection-letter",
      case_id: "case-rbi-2026-9812",
      status: "available",
      encryption_version: "caseops-pbkdf2-aes-gcm-2",
      metadata_ciphertext_base64: "bWV0YWRhdGEtY2lwaGVydGV4dC1yZWplY3Rpb24tbGV0dGVy",
      metadata_iv_base64: "aXYxMjM0NTY3ODkwMTI=",
      payload_iv_base64: "aXYxMjM0NTY3ODkwMTI=",
      salt_base64: "c2FsdDEyMzQ1Njc4OTAxMg==",
      kdf_iterations: 600000,
      ciphertext_sha256: "6b86b273ff34fce19d6b804eff5a3f5747ada4eaa22f1d49c01e52ddb7875b4b",
      ciphertext_bytes: 89400,
      created_at: new Date(Date.now() - 25 * 24 * 60 * 60 * 1000).toISOString(),
    },
  ],
  events: [
    {
      id: "evt-01-genesis",
      action: "case.created",
      before_hash: null,
      after_hash: "a1b2c3d4e5f60718293a4b5c6d7e8f90a1b2c3d4e5f60718293a4b5c6d7e8f90",
      previous_event_hash: null,
      event_hash: "1111222233334444555566667777888899990000aaaabbbbccccddddeeeeffff",
      occurred_at: new Date(Date.now() - 32 * 24 * 60 * 60 * 1000).toISOString(),
    },
    {
      id: "evt-02-bank-statement-staged",
      action: "evidence.staged",
      before_hash: "1111222233334444555566667777888899990000aaaabbbbccccddddeeeeffff",
      after_hash: "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
      previous_event_hash: "1111222233334444555566667777888899990000aaaabbbbccccddddeeeeffff",
      event_hash: "2222333344445555666677778888999900001111bbbbccccddddeeeeffffaaaa",
      occurred_at: new Date(Date.now() - 31 * 24 * 60 * 60 * 1000).toISOString(),
    },
    {
      id: "evt-03-ncrp-ack-finalized",
      action: "evidence.finalized",
      before_hash: "2222333344445555666677778888999900001111bbbbccccddddeeeeffffaaaa",
      after_hash: "7f83b1657ff1fc53b92dc18148a1d65dfc2d4b1fa3d677284addd200126d9069",
      previous_event_hash: "2222333344445555666677778888999900001111bbbbccccddddeeeeffffaaaa",
      event_hash: "3333444455556666777788889999000011112222ccccddddeeeeffffaaaabbbb",
      occurred_at: new Date(Date.now() - 31 * 24 * 60 * 60 * 1000).toISOString(),
    },
    {
      id: "evt-04-rejection-letter-finalized",
      action: "evidence.finalized",
      before_hash: "3333444455556666777788889999000011112222ccccddddeeeeffffaaaabbbb",
      after_hash: "6b86b273ff34fce19d6b804eff5a3f5747ada4eaa22f1d49c01e52ddb7875b4b",
      previous_event_hash: "3333444455556666777788889999000011112222ccccddddeeeeffffaaaabbbb",
      event_hash: "4444555566667777888899990000111122223333ddddeeeeffffaaaabbbbcccc",
      occurred_at: new Date(Date.now() - 25 * 24 * 60 * 60 * 1000).toISOString(),
    },
    {
      id: "evt-05-dossier-prepared",
      action: "dossier.generated",
      before_hash: "4444555566667777888899990000111122223333ddddeeeeffffaaaabbbbcccc",
      after_hash: "9999888877776666555544443333222211110000eeeeffffaaaabbbbccccdddd",
      previous_event_hash: "4444555566667777888899990000111122223333ddddeeeeffffaaaabbbbcccc",
      event_hash: "5555666677778888999900001111222233334444eeeeffffaaaabbbbccccdddd",
      occurred_at: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString(),
    },
  ],
};
