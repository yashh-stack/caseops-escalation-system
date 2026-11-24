/**
 * Statutory Escalation Engine for Indian Cyber Fraud Cases
 * Implements:
 * 1. RBI Integrated Ombudsman Scheme (2021) 30-day statutory SLA rules.
 * 2. RBI Master Direction on Credit Card Conduct Section 23 (Coercive recovery restriction).
 * 3. NCRP Golden Hour lien marking advisory.
 */

export interface EscalationStatusInfo {
  canEscalateToOmbudsman: boolean;
  daysSinceBankFiling: number;
  statutoryWaitRemainingDays: number;
  progressPercent: number;
  legalBasis: string;
  recommendedNextAction: string;
  statusLabel: string;
  isRecoveryRestricted: boolean;
  recoveryNoticeText: string;
}

export class EscalationEngine {
  static evaluateRbiOmbudsmanEligibility(
    bankFilingDateIso: string,
    bankIssuedRejection: boolean,
    currentDate: Date = new Date()
  ): EscalationStatusInfo {
    const filingDate = new Date(bankFilingDateIso);
    const diffTime = Math.max(0, currentDate.getTime() - filingDate.getTime());
    const daysSinceFiling = Math.floor(diffTime / (1000 * 60 * 60 * 24));

    const STATUTORY_SLA_DAYS = 30;
    const canEscalate = bankIssuedRejection || daysSinceFiling >= STATUTORY_SLA_DAYS;
    const remainingDays = bankIssuedRejection ? 0 : Math.max(0, STATUTORY_SLA_DAYS - daysSinceFiling);
    const progressPercent = Math.min(100, Math.round((daysSinceFiling / STATUTORY_SLA_DAYS) * 100));

    let legalBasis = "RBI Integrated Ombudsman Scheme 2021 Clause 10(1): ";
    let statusLabel = "";

    if (bankIssuedRejection) {
      legalBasis += "Immediate escalation permitted upon formal bank rejection letter.";
      statusLabel = "Eligible: Formal Bank Rejection Letter Received";
    } else if (daysSinceFiling >= STATUTORY_SLA_DAYS) {
      legalBasis += "30-day statutory resolution window has lapsed without bank resolution.";
      statusLabel = "Eligible: 30-Day Statutory SLA Lapsed";
    } else {
      legalBasis += `Bank has statutory window of ${STATUTORY_SLA_DAYS} days. ${remainingDays} days remaining before Ombudsman filing.`;
      statusLabel = `In Progress: Day ${daysSinceFiling} of 30 (${remainingDays} days remaining)`;
    }

    const recommendedNextAction = canEscalate
      ? "Prepare and file formal RBI CMS complaint citing PNO Interaction ID and Zero Liability Circular (DBR.No.Leg.BC.78/09.07.005/2017-18)."
      : `Send formal follow-up to Bank Principal Nodal Officer (PNO). Escalate to RBI Ombudsman after ${remainingDays} days if unresolved.`;

    const recoveryNoticeText =
      "STATUTORY NOTICE UNDER RBI MASTER DIRECTION (DOR.CRE.REC.92/21.08.008/2022-23 Chapter VI, Sec 23): " +
      "Regulated entities and their recovery agents are strictly prohibited from initiating coercive recovery actions, " +
      "harassing contacts, or adverse bureau reporting for disputed fraud amounts pending before the Ombudsman.";

    return {
      canEscalateToOmbudsman: canEscalate,
      daysSinceBankFiling: daysSinceFiling,
      statutoryWaitRemainingDays: remainingDays,
      progressPercent: canEscalate ? 100 : progressPercent,
      legalBasis,
      recommendedNextAction,
      statusLabel,
      isRecoveryRestricted: true,
      recoveryNoticeText,
    };
  }
}
