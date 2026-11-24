import React, { useMemo } from "react";
import {
  Clock,
  AlertTriangle,
  CheckCircle2,
  Shield,
  FileText,
  Lock,
  ArrowRight,
  TrendingUp,
  FileCheck,
  Building2,
  Calendar,
} from "lucide-react";
import { EscalationEngine } from "@/lib/escalationEngine";
import type { CaseRecord, EvidenceRecord, LedgerEvent } from "@/lib/apiClient";

interface OverviewTabProps {
  caseRecord: CaseRecord | null;
  evidence: EvidenceRecord[];
  events: LedgerEvent[];
  bankFilingDate: string;
  setBankFilingDate: (date: string) => void;
  bankIssuedRejection: boolean;
  setBankIssuedRejection: (val: boolean) => void;
  disputedAmount: string;
  setDisputedAmount: (amount: string) => void;
  bankName: string;
  setBankName: (name: string) => void;
  caseTitle: string;
  setCaseTitle: (title: string) => void;
  onCreateCase: () => void;
  onNavigateTab: (tab: string) => void;
  busy: boolean;
}

export const OverviewTab: React.FC<OverviewTabProps> = ({
  caseRecord,
  evidence,
  events,
  bankFilingDate,
  setBankFilingDate,
  bankIssuedRejection,
  setBankIssuedRejection,
  disputedAmount,
  setDisputedAmount,
  bankName,
  setBankName,
  caseTitle,
  setCaseTitle,
  onCreateCase,
  onNavigateTab,
  busy,
}) => {
  const slaStatus = useMemo(() => {
    return EscalationEngine.evaluateRbiOmbudsmanEligibility(
      bankFilingDate,
      bankIssuedRejection
    );
  }, [bankFilingDate, bankIssuedRejection]);

  return (
    <div className="space-y-6">
      {/* Case Header Card */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 pb-5">
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
              Active Investigation Boundary
            </span>
            {caseRecord ? (
              <div className="mt-2">
                <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
                  {caseRecord.title}
                </h1>
                <p className="text-xs font-mono text-slate-500 mt-1">
                  Case ID: {caseRecord.id} · Created {new Date(caseRecord.created_at).toLocaleDateString()}
                </p>
              </div>
            ) : (
              <div className="mt-3">
                <h2 className="text-lg font-bold text-slate-900">
                  Initialize Protected Case File
                </h2>
                <p className="text-xs text-slate-500">
                  Open an encrypted multi-tenant case workspace bound by PostgreSQL RLS.
                </p>
              </div>
            )}
          </div>

          {!caseRecord && (
            <div className="flex items-center gap-2">
              <input
                className="w-full sm:w-72 rounded-lg border border-slate-300 p-2 text-sm focus:border-emerald-600 focus:outline-hidden"
                value={caseTitle}
                placeholder="e.g. Unauthorized UPI Debits"
                onChange={e => setCaseTitle(e.target.value)}
              />
              <button
                type="button"
                disabled={busy || !caseTitle.trim()}
                onClick={onCreateCase}
                className="rounded-lg bg-emerald-800 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-900 transition-colors disabled:opacity-50 whitespace-nowrap shadow-xs"
              >
                Create Case
              </button>
            </div>
          )}
        </div>

        {/* Quick parameters grid */}
        <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3.5">
            <div className="flex items-center justify-between text-slate-500 text-xs">
              <span className="font-medium">Disputed Amount</span>
              <TrendingUp className="h-4 w-4 text-emerald-600" />
            </div>
            <div className="mt-2 flex items-baseline gap-1">
              <span className="text-xs font-semibold text-slate-500">INR</span>
              <input
                type="text"
                value={disputedAmount}
                onChange={e => setDisputedAmount(e.target.value)}
                placeholder="1,45,000.00"
                className="text-lg font-bold text-slate-900 bg-transparent border-b border-dashed border-slate-300 focus:border-emerald-600 focus:outline-hidden w-full font-mono"
              />
            </div>
          </div>

          <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3.5">
            <div className="flex items-center justify-between text-slate-500 text-xs">
              <span className="font-medium">Regulated Entity</span>
              <Building2 className="h-4 w-4 text-slate-500" />
            </div>
            <input
              type="text"
              value={bankName}
              onChange={e => setBankName(e.target.value)}
              placeholder="HDFC Bank / SBI"
              className="mt-2 text-sm font-bold text-slate-900 bg-transparent border-b border-dashed border-slate-300 focus:border-emerald-600 focus:outline-hidden w-full"
            />
          </div>

          <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3.5">
            <div className="flex items-center justify-between text-slate-500 text-xs">
              <span className="font-medium">Evidence Exhibits</span>
              <Lock className="h-4 w-4 text-emerald-700" />
            </div>
            <p className="mt-2 text-lg font-bold text-slate-900">
              {evidence.length}{" "}
              <span className="text-xs font-normal text-slate-500">
                encrypted items
              </span>
            </p>
          </div>

          <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3.5">
            <div className="flex items-center justify-between text-slate-500 text-xs">
              <span className="font-medium">Immutable Chain</span>
              <FileCheck className="h-4 w-4 text-teal-700" />
            </div>
            <p className="mt-2 text-lg font-bold text-slate-900 font-mono">
              {events.length}{" "}
              <span className="text-xs font-normal font-sans text-slate-500">
                blocks verified
              </span>
            </p>
          </div>
        </div>
      </section>

      {/* Statutory RBI Ombudsman Countdown Clock */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-3">
            <div className={`p-2.5 rounded-xl ${slaStatus.canEscalateToOmbudsman ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"}`}>
              <Clock className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                RBI Integrated Ombudsman Statutory SLA Clock
              </h2>
              <p className="text-xs text-slate-500">
                Clause 10(1): Statutory 30-Day Bank Resolution SLA Tracking
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span
              className={`rounded-full px-3 py-1 text-xs font-bold inline-flex items-center gap-1.5 ${
                slaStatus.canEscalateToOmbudsman
                  ? "bg-emerald-100 text-emerald-800 border border-emerald-300"
                  : "bg-amber-100 text-amber-800 border border-amber-300"
              }`}
            >
              {slaStatus.canEscalateToOmbudsman ? (
                <>
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  ESCALATION WINDOW OPEN
                </>
              ) : (
                <>
                  <Clock className="h-3.5 w-3.5" />
                  STATUTORY WAIT: {slaStatus.statutoryWaitRemainingDays} DAYS
                </>
              )}
            </span>
          </div>
        </div>

        {/* Progress Bar & Day Calculations */}
        <div className="mt-5 space-y-3">
          <div className="flex justify-between items-center text-xs">
            <span className="font-medium text-slate-700">
              Bank Filing Date:{" "}
              <input
                type="date"
                value={bankFilingDate}
                onChange={e => setBankFilingDate(e.target.value)}
                className="font-mono ml-1 px-1.5 py-0.5 rounded border border-slate-300 text-slate-900"
              />
            </span>
            <span className="font-semibold text-slate-600">
              {slaStatus.daysSinceBankFiling} of 30 statutory days elapsed ({slaStatus.progressPercent}%)
            </span>
          </div>

          <div className="w-full bg-slate-100 rounded-full h-3 overflow-hidden border border-slate-200">
            <div
              className={`h-full transition-all duration-500 rounded-full ${
                slaStatus.canEscalateToOmbudsman ? "bg-emerald-600" : "bg-amber-500"
              }`}
              style={{ width: `${slaStatus.progressPercent}%` }}
            />
          </div>

          {/* Rejection Override Toggle */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
            <label className="flex items-center gap-2.5 cursor-pointer text-xs font-semibold text-slate-800">
              <input
                type="checkbox"
                checked={bankIssuedRejection}
                onChange={e => setBankIssuedRejection(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-emerald-700 focus:ring-emerald-600"
              />
              <span>
                Bank has issued formal rejection letter (Unlocks immediate Ombudsman filing)
              </span>
            </label>

            <button
              type="button"
              onClick={() => onNavigateTab("dossier")}
              disabled={!slaStatus.canEscalateToOmbudsman}
              className="flex items-center gap-1.5 rounded-lg bg-emerald-800 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-900 transition-colors disabled:opacity-40 shadow-xs self-start sm:self-auto"
            >
              <span>Draft Ombudsman Complaint</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Legal Basis & Coercive Recovery Notice */}
        <div className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
            <div className="flex items-center gap-2 font-bold text-slate-800 mb-1">
              <Shield className="h-4 w-4 text-emerald-700" />
              Statutory Basis &amp; Circular
            </div>
            <p className="text-slate-600 leading-relaxed">
              {slaStatus.legalBasis}
            </p>
            <p className="mt-2 text-[11px] text-slate-500">
              <strong>Recommendation:</strong> {slaStatus.recommendedNextAction}
            </p>
          </div>

          <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-3.5">
            <div className="flex items-center gap-2 font-bold text-amber-900 mb-1">
              <AlertTriangle className="h-4 w-4 text-amber-700" />
              Coercive Debt Recovery Prohibition
            </div>
            <p className="text-amber-950 text-[11px] leading-relaxed">
              {slaStatus.recoveryNoticeText}
            </p>
          </div>
        </div>
      </section>

      {/* Action Shortcut Tiles */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => onNavigateTab("vault")}
          className="flex flex-col text-left p-5 rounded-2xl border border-slate-200 bg-white hover:border-emerald-500 hover:shadow-md transition-all group"
        >
          <div className="p-2.5 rounded-xl bg-emerald-50 text-emerald-800 w-fit group-hover:bg-emerald-800 group-hover:text-white transition-colors">
            <Lock className="h-5 w-5" />
          </div>
          <h3 className="mt-3 font-bold text-slate-900 text-sm">
            1. Evidence Vault
          </h3>
          <p className="mt-1 text-xs text-slate-500 leading-relaxed">
            Upload PDF/images with magic bytes inspection and PBKDF2 encryption.
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab("dossier")}
          className="flex flex-col text-left p-5 rounded-2xl border border-slate-200 bg-white hover:border-emerald-500 hover:shadow-md transition-all group"
        >
          <div className="p-2.5 rounded-xl bg-teal-50 text-teal-800 w-fit group-hover:bg-teal-800 group-hover:text-white transition-colors">
            <FileText className="h-5 w-5" />
          </div>
          <h3 className="mt-3 font-bold text-slate-900 text-sm">
            2. Ombudsman Dossier
          </h3>
          <p className="mt-1 text-xs text-slate-500 leading-relaxed">
            Generate citation-ready representations with SHA-256 exhibit tables.
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab("redactor")}
          className="flex flex-col text-left p-5 rounded-2xl border border-slate-200 bg-white hover:border-emerald-500 hover:shadow-md transition-all group"
        >
          <div className="p-2.5 rounded-xl bg-amber-50 text-amber-800 w-fit group-hover:bg-amber-800 group-hover:text-white transition-colors">
            <Shield className="h-5 w-5" />
          </div>
          <h3 className="mt-3 font-bold text-slate-900 text-sm">
            3. DPDP Redactor
          </h3>
          <p className="mt-1 text-xs text-slate-500 leading-relaxed">
            Scrub Indian Aadhaar, PAN, Card, and UPI identifiers before sharing.
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab("ledger")}
          className="flex flex-col text-left p-5 rounded-2xl border border-slate-200 bg-white hover:border-emerald-500 hover:shadow-md transition-all group"
        >
          <div className="p-2.5 rounded-xl bg-slate-100 text-slate-800 w-fit group-hover:bg-slate-800 group-hover:text-white transition-colors">
            <FileCheck className="h-5 w-5" />
          </div>
          <h3 className="mt-3 font-bold text-slate-900 text-sm">
            4. Audit Ledger
          </h3>
          <p className="mt-1 text-xs text-slate-500 leading-relaxed">
            Inspect the tamper-evident SHA-256 chain and verify cryptographic integrity.
          </p>
        </button>
      </section>
    </div>
  );
};
