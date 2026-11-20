import { describe, it } from 'node:test';
import assert from 'node:assert';
import { computeSha256, computeChainHash, verifyIntegrity } from '../src/lib/evidence-hasher.js';
import { PiiMasker } from '../src/lib/pii-masker.js';
import { UploadValidator } from '../src/lib/upload-validator.js';
import { EscalationEngine } from '../src/lib/escalation-engine.js';
import { DossierBuilder } from '../src/lib/dossier-builder.js';
import { AuditLogger } from '../src/lib/audit-logger.js';
import { CaseRecord, TimelineEvent, EvidenceFile } from '../src/types/index.js';

describe('CaseOps Core Verification Suite', () => {

  describe('1. Cryptographic Evidence Hashing & Tamper Detection', () => {
    it('computes deterministic SHA-256 hash', () => {
      const data = 'Incident Statement: Unauthorized debit on card 0777';
      const hash1 = computeSha256(data);
      const hash2 = computeSha256(data);
      assert.strictEqual(hash1, hash2);
      assert.strictEqual(hash1.length, 64);
    });

    it('detects tampering when evidence payload is modified', () => {
      const original = 'PNO confirms no dues payable on 16-Sep-2026';
      const tampered = 'PNO confirms dues payable on 16-Sep-2026';
      const hashOriginal = computeSha256(original);
      
      assert.strictEqual(verifyIntegrity(original, hashOriginal), true);
      assert.strictEqual(verifyIntegrity(tampered, hashOriginal), false);
    });

    it('computes chronological chain hash across timeline events', () => {
      const event1 = '2025-10-27: Unauthorized debit INR 24698';
      const event2 = '2026-09-16: PNO written confirmation no dues';
      const hash1 = computeChainHash(event1, 'GENESIS');
      const hash2 = computeChainHash(event2, hash1);
      
      assert.notStrictEqual(hash1, hash2);
      assert.strictEqual(hash2.length, 64);
    });
  });

  describe('2. Indian PII Masking & Data Minimization (DPDP Act)', () => {
    it('masks 12-digit Indian Aadhaar number preserving last 4 digits', () => {
      const masked = PiiMasker.maskAadhaar('Aadhaar: 1234 5678 9012 and 9876-5432-1098');
      assert.strictEqual(masked, 'Aadhaar: XXXXXXXX9012 and XXXXXXXX1098');
    });

    it('masks Indian PAN preserving first 2 and last character', () => {
      const masked = PiiMasker.maskPan('PAN: ABCDE1234F');
      assert.strictEqual(masked, 'PAN: AB***F');
    });

    it('masks 16-digit credit/debit card numbers preserving last 4 digits', () => {
      const masked = PiiMasker.maskCardNumber('Disputed Card: 4111 2222 3333 0777');
      assert.strictEqual(masked, 'Disputed Card: ****-****-****-0777');
    });

    it('masks Indian mobile numbers', () => {
      const masked = PiiMasker.maskMobile('Contact: +91 9461572488');
      assert.strictEqual(masked, 'Contact: +91 ******2488');
    });

    it('masks UPI handles', () => {
      const masked = PiiMasker.maskUpiId('Payee: merchant_receiver@okaxis');
      assert.strictEqual(masked, 'Payee: m***@okaxis');
    });

    it('sanitizes mixed narrative containing multiple PII fields', () => {
      const raw = 'Victim Yash (PAN: KTMPS4765R, Card: 4111-2222-3333-0777, Phone: 9461572488) lost money to fraud@okicici';
      const clean = PiiMasker.sanitizeAll(raw);
      assert.ok(!clean.includes('KTMPS4765R'));
      assert.ok(!clean.includes('4111-2222-3333'));
      assert.ok(!clean.includes('9461572488'));
      assert.ok(clean.includes('0777'));
    });
  });

  describe('3. File Upload Safety & Magic Bytes Validation', () => {
    it('accepts genuine PDF buffer with %PDF magic bytes', () => {
      const pdfBuffer = Buffer.from('%PDF-1.7 header data and legitimate pdf bytes');
      const res = UploadValidator.validate('Doc1_Notice.pdf', pdfBuffer, 'application/pdf');
      assert.strictEqual(res.isValid, true);
      assert.strictEqual(res.detectedMimeType, 'application/pdf');
    });

    it('rejects double extension attacks (.pdf.exe)', () => {
      const pdfBuffer = Buffer.from('%PDF-1.7 header data');
      const res = UploadValidator.validate('malicious.pdf.exe', pdfBuffer, 'application/pdf');
      assert.strictEqual(res.isValid, false);
      assert.ok(res.error?.includes('Double file extensions are strictly prohibited'));
    });

    it('rejects directory traversal in filenames', () => {
      const pdfBuffer = Buffer.from('%PDF-1.7');
      const res = UploadValidator.validate('../../etc/passwd.pdf', pdfBuffer, 'application/pdf');
      assert.strictEqual(res.isValid, false);
      assert.ok(res.error?.includes('Path traversal'));
    });

    it('rejects MIME type spoofing (claiming PDF for arbitrary text)', () => {
      const fakeBuffer = Buffer.from('Plain text claiming to be a pdf file');
      const res = UploadValidator.validate('statement.pdf', fakeBuffer, 'application/pdf');
      assert.strictEqual(res.isValid, false);
      assert.ok(res.error?.includes('Unrecognized file binary signature'));
    });

    it('rejects files exceeding 5MB portal statutory limit', () => {
      const largeBuffer = Buffer.alloc(5 * 1024 * 1024 + 1); // 5MB + 1 byte
      largeBuffer.write('%PDF-1.7');
      const res = UploadValidator.validate('big.pdf', largeBuffer, 'application/pdf');
      assert.strictEqual(res.isValid, false);
      assert.ok(res.error?.includes('exceeds 5MB'));
    });
  });

  describe('4. RBI Integrated Ombudsman Escalation State Engine', () => {
    it('enforces 30-day statutory waiting period from Bank PNO filing', () => {
      const filingDate = new Date(Date.now() - 10 * 24 * 60 * 60 * 1000).toISOString(); // 10 days ago
      const status = EscalationEngine.evaluateRbiOmbudsmanEligibility(filingDate, false);
      
      assert.strictEqual(status.canEscalateToOmbudsman, false);
      assert.strictEqual(status.statutoryWaitRemainingDays, 20);
    });

    it('permits immediate Ombudsman escalation when Bank issues formal rejection letter', () => {
      const filingDate = new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString(); // 5 days ago
      const status = EscalationEngine.evaluateRbiOmbudsmanEligibility(filingDate, true);
      
      assert.strictEqual(status.canEscalateToOmbudsman, true);
      assert.strictEqual(status.statutoryWaitRemainingDays, 0);
    });

    it('issues statutory coercive recovery prohibition notice when Ombudsman is active', () => {
      const protection = EscalationEngine.verifyRecoveryProtection(true);
      assert.strictEqual(protection.isRecoveryRestricted, true);
      assert.ok(protection.statutoryNotice.includes('COERCIVE RECOVERY STRICTLY BARRED'));
      assert.ok(protection.statutoryNotice.includes('DBR.No.Leg.BC.78/09.07.005/2017-18'));
    });
  });

  describe('5. Escalation Dossier Generator & Source-Linked Markdown', () => {
    const mockCase: CaseRecord = {
      id: 'case_test_001',
      victimId: 'user_yash_01',
      title: 'Unauthorized SBI Card Debit INR 24698 & Unlawful Recovery',
      category: 'card_fraud',
      disputedAmountInr: 24698,
      incidentDate: '2025-10-27T10:00:00Z',
      status: 'escalated_bank_pno',
      bankName: 'SBI Cards and Payment Services Pvt Ltd',
      cardLast4: '0777',
      merchantOrPayee: 'WWW MI COM',
      pnoInteractionId: '1-418655266539',
      rbiCmsComplaintNumber: 'N202627010022099',
      ncrpAckNumber: '32710250092768',
      createdAt: '2026-10-01T00:00:00Z',
      updatedAt: '2026-10-18T00:00:00Z',
      isDeleted: false
    };

    const mockEvents: TimelineEvent[] = [
      {
        id: 'ev_1',
        caseId: 'case_test_001',
        eventDate: '2025-10-27T10:00:00Z',
        title: 'Unauthorized Debit',
        description: 'INR 24,698 debited for merchant WWW MI COM without OTP or consent',
        sourceType: 'bank_email',
        sourceReference: 'SBI-SMS-ALERT',
        createdAt: '2026-10-01T00:00:00Z'
      },
      {
        id: 'ev_2',
        caseId: 'case_test_001',
        eventDate: '2026-09-16T12:00:00Z',
        title: 'PNO Written Confirmation',
        description: 'PNO issued written confirmation stating no dues payable on card 0777',
        sourceType: 'official_order',
        sourceReference: 'PNO-Letter-1-418655266539',
        createdAt: '2026-10-01T00:00:00Z'
      }
    ];

    const mockEvidence: EvidenceFile[] = [
      {
        id: 'doc_1',
        caseId: 'case_test_001',
        uploaderId: 'user_yash_01',
        fileName: 'PNO_No_Dues_Letter.pdf',
        fileSizeBytes: 125000,
        mimeType: 'application/pdf',
        sha256Hash: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
        storagePath: 'cases/case_test_001/doc_1.pdf',
        verifiedIntegrity: true,
        retentionExpiresAt: '2029-10-01T00:00:00Z',
        isDeleted: false,
        uploadedAt: '2026-10-01T00:00:00Z'
      }
    ];

    it('generates fully cited Ombudsman dossier with SHA-256 evidence table', () => {
      const dossier = DossierBuilder.buildOmbudsmanDossier(
        mockCase,
        mockEvents,
        mockEvidence,
        'Yash Sharma',
        'Alwar, Rajasthan'
      );

      assert.strictEqual(dossier.caseId, 'case_test_001');
      assert.strictEqual(dossier.destination, 'rbi_ombudsman');
      assert.ok(dossier.markdownDossier.includes('SBI Cards and Payment Services Pvt Ltd'));
      assert.ok(dossier.markdownDossier.includes('****-****-****-0777'));
      assert.ok(dossier.markdownDossier.includes('DBR.No.Leg.BC.78/09.07.005/2017-18'));
      assert.ok(dossier.markdownDossier.includes('e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'));
    });
  });

  describe('6. Immutable Audit Trail & Sanitized Hashing', () => {
    it('records sanitized audit entry with SHA-256 payload hash without storing raw secrets', () => {
      AuditLogger._resetForTesting();
      const rawSecret = { pan: 'KTMPS4765R', card: '4111222233330777', cvv: '123' };
      
      const entry = AuditLogger.record(
        'case_101',
        'victim_01',
        'victim',
        'evidence_uploaded',
        'Uploaded credit card fraud evidence for card 4111222233330777',
        rawSecret
      );

      assert.strictEqual(entry.action, 'evidence_uploaded');
      assert.ok(!entry.detailsSanitized.includes('4111222233330777'));
      assert.ok(entry.detailsSanitized.includes('0777'));
      assert.strictEqual(entry.payloadHash.length, 64);
      assert.strictEqual(AuditLogger.getTrailForCase('case_101').length, 1);
    });
  });

  describe('7. Multi-Tenant Authorization Denial Simulation', () => {
    function authorizeAccess(
      requestingUserId: string,
      requestingUserOrgId: string | undefined,
      requestingRole: string,
      targetCase: CaseRecord
    ): boolean {
      if (requestingUserId === targetCase.victimId) return true;
      if (requestingUserId === targetCase.assignedHelperId) return true;
      if (
        targetCase.orgId &&
        requestingUserOrgId === targetCase.orgId &&
        ['advocate', 'investigator', 'org_admin'].includes(requestingRole)
      ) {
        return true;
      }
      return false;
    }

    it('denies access to unauthorized third-party user', () => {
      const victimCase: CaseRecord = {
        id: 'case_secret_1',
        victimId: 'user_alice',
        title: 'UPI Fraud',
        category: 'upi_phishing',
        disputedAmountInr: 50000,
        incidentDate: '2026-01-01',
        status: 'active',
        bankName: 'HDFC Bank',
        createdAt: '2026-01-01',
        updatedAt: '2026-01-01',
        isDeleted: false
      };

      // Attacker trying to view Alice's case
      const isAllowed = authorizeAccess('user_mallory', undefined, 'victim', victimCase);
      assert.strictEqual(isAllowed, false, 'Mallory must not access Alice case');
    });

    it('allows access to legitimate assigned advocate in same organization', () => {
      const victimCase: CaseRecord = {
        id: 'case_secret_2',
        victimId: 'user_bob',
        orgId: 'legal_aid_delhi',
        title: 'Loan App Harassment',
        category: 'loan_app_harassment',
        disputedAmountInr: 15000,
        incidentDate: '2026-01-01',
        status: 'active',
        bankName: 'ICICI Bank',
        createdAt: '2026-01-01',
        updatedAt: '2026-01-01',
        isDeleted: false
      };

      const isAllowed = authorizeAccess('advocate_sharma', 'legal_aid_delhi', 'advocate', victimCase);
      assert.strictEqual(isAllowed, true, 'Assigned advocate in same org must be granted access');
    });

    it('denies access to advocate belonging to a different organization', () => {
      const victimCase: CaseRecord = {
        id: 'case_secret_3',
        victimId: 'user_carol',
        orgId: 'legal_aid_delhi',
        title: 'Investment Scam',
        category: 'investment_scam',
        disputedAmountInr: 200000,
        incidentDate: '2026-01-01',
        status: 'active',
        bankName: 'Axis Bank',
        createdAt: '2026-01-01',
        updatedAt: '2026-01-01',
        isDeleted: false
      };

      const isAllowed = authorizeAccess('advocate_patel', 'legal_aid_mumbai', 'advocate', victimCase);
      assert.strictEqual(isAllowed, false, 'Cross-org advocate access must be strictly denied');
    });
  });
});
