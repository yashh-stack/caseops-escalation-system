import { CaseStatus, EscalationLevel, EscalationRecord } from '../types/index.js';

export interface EscalationStatusInfo {
  canEscalateToOmbudsman: boolean;
  daysSinceBankFiling: number;
  statutoryWaitRemainingDays: number;
  legalBasis: string;
  recommendedNextAction: string;
}

export class EscalationEngine {
  /**
   * Evaluates statutory eligibility for RBI Integrated Ombudsman Scheme (2021).
   * Rule: Must wait 30 days from formal Bank/PNO filing, UNLESS Bank issued an outright rejection letter earlier.
   */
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

    let legalBasis = 'RBI Integrated Ombudsman Scheme 2021 Clause 10(1): ';
    if (bankIssuedRejection) {
      legalBasis += 'Immediate escalation permitted upon formal bank rejection.';
    } else if (daysSinceFiling >= STATUTORY_SLA_DAYS) {
      legalBasis += '30-day statutory resolution window has lapsed without bank resolution.';
    } else {
      legalBasis += `Bank has statutory window of ${STATUTORY_SLA_DAYS} days. ${remainingDays} days remaining before Ombudsman filing.`;
    }

    const recommendedNextAction = canEscalate
      ? 'Prepare and file formal RBI CMS complaint citing PNO Interaction ID and Zero Liability Circular.'
      : `Send formal follow-up to Bank Principal Nodal Officer; escalate to RBI Ombudsman after ${remainingDays} days.`;

    return {
      canEscalateToOmbudsman: canEscalate,
      daysSinceBankFiling: daysSinceFiling,
      statutoryWaitRemainingDays: remainingDays,
      legalBasis,
      recommendedNextAction
    };
  }

  /**
   * Verifies protection against third-party recovery during Ombudsman pendency.
   * Under RBI Master Direction on Credit Card Conduct (Chapter VI, Section 23),
   * banks/recovery agents are barred from coercive debt recovery on disputed transactions under active adjudication.
   */
  static verifyRecoveryProtection(ombudsmanNoticeActive: boolean): {
    isRecoveryRestricted: boolean;
    statutoryNotice: string;
  } {
    if (ombudsmanNoticeActive) {
      return {
        isRecoveryRestricted: true,
        statutoryNotice:
          'COERCIVE RECOVERY STRICTLY BARRED: Matter is under active adjudication by RBI Integrated Ombudsman. ' +
          'Pursuant to RBI Master Direction on Credit Card Conduct (Chapter VI) & Circular DBR.No.Leg.BC.78/09.07.005/2017-18, ' +
          'recovery calls, late fees, and adverse credit bureau reporting are suspended.'
      };
    }
    return {
      isRecoveryRestricted: false,
      statutoryNotice: 'No active Ombudsman notice registered. Standard bank grievance rules apply.'
    };
  }
}
