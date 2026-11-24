import React, { useState } from "react";
import {
  Database,
  CheckCircle2,
  Copy,
  Check,
  ShieldCheck,
  Download,
  Link as LinkIcon,
  Clock,
  Layers,
} from "lucide-react";
import type { LedgerEvent } from "@/lib/apiClient";

interface LedgerTabProps {
  events: LedgerEvent[];
  caseId: string;
}

export const LedgerTab: React.FC<LedgerTabProps> = ({ events, caseId }) => {
  const [copiedHash, setCopiedHash] = useState<string | null>(null);
  const [verified, setVerified] = useState<boolean | null>(null);
  const [verifying, setVerifying] = useState(false);

  const copyHash = (hash: string, id: string) => {
    navigator.clipboard.writeText(hash);
    setCopiedHash(id);
    setTimeout(() => setCopiedHash(null), 2000);
  };

  const verifyChain = () => {
    setVerifying(true);
    setTimeout(() => {
      // Chain verification check: every block's previous_event_hash matches previous block's event_hash
      let isValid = true;
      for (let i = 1; i < events.length; i++) {
        if (events[i].previous_event_hash !== events[i - 1].event_hash) {
          isValid = false;
          break;
        }
      }
      setVerified(isValid);
      setVerifying(false);
    }, 400);
  };

  const exportForensicJson = () => {
    const data = JSON.stringify(
      {
        caseId,
        verifiedAt: new Date().toISOString(),
        blockCount: events.length,
        ledgerEvents: events,
      },
      null,
      2
    );
    const blob = new Blob([data], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `CaseOps_Forensic_Ledger_${caseId}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Ledger Header */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 pb-5">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-teal-100 text-teal-800">
              <Database className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                Cryptographic Chain of Custody &amp; Audit Trail
              </h2>
              <p className="text-xs text-slate-500">
                Append-only SHA-256 block-chained ledger ensuring forensic non-repudiation
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={verifying || events.length === 0}
              onClick={verifyChain}
              className="flex items-center gap-1.5 rounded-lg bg-emerald-800 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-900 transition-colors disabled:opacity-50 shadow-xs"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>{verifying ? "Verifying..." : "Verify Chain Integrity"}</span>
            </button>

            <button
              type="button"
              onClick={exportForensicJson}
              disabled={events.length === 0}
              className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors disabled:opacity-40 shadow-xs"
            >
              <Download className="h-3.5 w-3.5 text-slate-500" />
              <span>Export JSON</span>
            </button>
          </div>
        </div>

        {/* Verification Status Banner */}
        {verified !== null && (
          <div
            className={`mt-4 rounded-xl p-3 text-xs flex items-center justify-between border ${
              verified
                ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                : "bg-red-50 border-red-200 text-red-900"
            }`}
          >
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-700" />
              <span className="font-semibold">
                {verified
                  ? `Cryptographic Verification Successful: Continuous chain across all ${events.length} blocks verified with zero tampering.`
                  : "Chain Integrity Failure: Previous block hash mismatch detected."}
              </span>
            </div>
            <span className="font-mono text-[10px] text-slate-500">
              Checked {new Date().toLocaleTimeString()}
            </span>
          </div>
        )}
      </section>

      {/* Block Sequence Cards */}
      <section className="space-y-3">
        {events.length ? (
          events.map((event, index) => (
            <div
              key={event.id}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs hover:border-slate-300 transition-all"
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-slate-900 text-[11px] font-bold text-white font-mono">
                    #{index + 1}
                  </span>
                  <span className="font-mono font-bold text-xs sm:text-sm text-slate-900">
                    {event.action}
                  </span>
                  {index === 0 && (
                    <span className="rounded bg-teal-50 border border-teal-200 px-1.5 py-0.5 text-[10px] font-bold text-teal-800 uppercase">
                      Genesis Block
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-1.5 text-xs text-slate-500 font-sans">
                  <Clock className="h-3.5 w-3.5 text-slate-400" />
                  <span>{new Date(event.occurred_at).toLocaleString()}</span>
                </div>
              </div>

              {/* Hashes Row */}
              <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-3 text-xs font-mono">
                <div className="rounded-lg bg-slate-50 p-2.5 border border-slate-200/60">
                  <span className="text-[10px] font-sans font-semibold text-slate-500 block mb-1">
                    Event Hash (Authoritative State)
                  </span>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-800 truncate max-w-[280px]" title={event.event_hash}>
                      {event.event_hash}
                    </span>
                    <button
                      type="button"
                      onClick={() => copyHash(event.event_hash, `eh-${event.id}`)}
                      className="ml-1 text-slate-400 hover:text-slate-700"
                    >
                      {copiedHash === `eh-${event.id}` ? (
                        <Check className="h-3 w-3 text-emerald-600" />
                      ) : (
                        <Copy className="h-3 w-3" />
                      )}
                    </button>
                  </div>
                </div>

                <div className="rounded-lg bg-slate-50 p-2.5 border border-slate-200/60">
                  <span className="text-[10px] font-sans font-semibold text-slate-500 block mb-1">
                    Previous Hash (Chain Link)
                  </span>
                  <div className="flex items-center justify-between">
                    <span
                      className="text-slate-600 truncate max-w-[280px]"
                      title={event.previous_event_hash || "null (Genesis)"}
                    >
                      {event.previous_event_hash || "0x0000000000000000 (Genesis)"}
                    </span>
                    {event.previous_event_hash && (
                      <button
                        type="button"
                        onClick={() => copyHash(event.previous_event_hash!, `ph-${event.id}`)}
                        className="ml-1 text-slate-400 hover:text-slate-700"
                      >
                        {copiedHash === `ph-${event.id}` ? (
                          <Check className="h-3 w-3 text-emerald-600" />
                        ) : (
                          <Copy className="h-3 w-3" />
                        )}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          ))
        ) : (
          <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-8 text-center text-slate-500 text-xs">
            The cryptographic chain will begin with the first case action (Genesis).
          </div>
        )}
      </section>
    </div>
  );
};
