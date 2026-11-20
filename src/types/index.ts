/**
 * CaseOps — Core Type Definitions
 * India Digital Fraud Escalation & Evidence Management System
 */

export type UserRole = 'victim' | 'advocate' | 'investigator' | 'org_admin';

export interface UserProfile {
  id: string;
  email: string;
  fullName: string;
  maskedMobile: string; // E.g. "+91 ******2488"
  role: UserRole;
  orgId?: string;
  createdAt: string;
  updatedAt: string;
}

export type FraudCategory =
  | 'unauthorized_transaction'
  | 'card_fraud'
  | 'upi_phishing'
  | 'identity_theft'
  | 'loan_app_harassment'
  | 'investment_scam'
  | 'epfo_claim_block';

export type CaseStatus =
  | 'draft'
  | 'active'
  | 'escalated_bank_pno'
  | 'escalated_rbi_ombudsman'
  | 'escalated_ncrp'
  | 'pending_hearing'
  | 'settled'
  | 'closed';

export interface CaseRecord {
  id: string;
  victimId: string;
  assignedHelperId?: string;
  orgId?: string;
  title: string;
  category: FraudCategory;
  disputedAmountInr: number;
  incidentDate: string; // ISO 8601
  status: CaseStatus;
  bankName: string;
  cardLast4?: string;
  accountNumberMasked?: string;
  merchantOrPayee?: string;
  pnoInteractionId?: string;
  rbiCmsComplaintNumber?: string;
  ncrpAckNumber?: string;
  createdAt: string;
  updatedAt: string;
  isDeleted: boolean;
}

export interface TimelineEvent {
  id: string;
  caseId: string;
  eventDate: string; // ISO 8601
  title: string;
  description: string;
  sourceType: 'user_statement' | 'bank_email' | 'portal_screenshot' | 'ombudsman_notice' | 'official_order';
  sourceReference?: string;
  evidenceId?: string;
  createdAt: string;
}

export interface EvidenceFile {
  id: string;
  caseId: string;
  uploaderId: string;
  fileName: string;
  fileSizeBytes: number;
  mimeType: string;
  sha256Hash: string;
  storagePath: string;
  uploadedAt: string;
  verifiedIntegrity: boolean;
  retentionExpiresAt: string;
  isDeleted: boolean;
}

export type EscalationLevel = 'bank_branch' | 'bank_pno' | 'rbi_ombudsman' | 'ncrp_portal' | 'nalsa_legal_aid' | 'consumer_forum';

export interface EscalationRecord {
  id: string;
  caseId: string;
  level: EscalationLevel;
  destinationAuthority: string;
  referenceNumber: string;
  filingDate: string;
  statutoryDeadlineDate: string; // e.g. 30 days post PNO filing
  status: 'pending_response' | 'rejection_received' | 'partial_relief' | 'full_relief' | 'escalated_next_tier';
  notes: string;
  createdAt: string;
}

export interface AuditLogEntry {
  id: string;
  caseId: string;
  actorId: string;
  actorRole: UserRole;
  action: 'case_created' | 'evidence_uploaded' | 'evidence_viewed' | 'dossier_exported' | 'case_shared' | 'erasure_requested';
  detailsSanitized: string;
  payloadHash: string;
  timestamp: string;
}

export interface ConsentRecord {
  id: string;
  caseId: string;
  victimId: string;
  consentPurpose: 'case_management' | 'advocate_delegation' | 'ombudsman_filing' | 'dpdp_retention';
  grantedAt: string;
  revokedAt?: string;
  ipAddressMasked: string;
}
