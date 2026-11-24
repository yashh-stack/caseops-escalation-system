import React, { useState, useMemo } from "react";
import {
  FileText,
  Copy,
  Check,
  Download,
  Printer,
  ShieldCheck,
  AlertCircle,
  FileSignature,
} from "lucide-react";
import { DossierBuilder } from "@/lib/dossierBuilder";
import type { CaseRecord, EvidenceRecord } from "@/lib/apiClient";

interface DossierTabProps {
  caseRecord: CaseRecord | null;
  evidence: EvidenceRecord[];
  bankName: string;
  accountOrCardMasked: string;
  disputedAmount: string;
  incidentDate: string;
  bankPnoRef: string;
  setBankPnoRef: (val: string) => void;
  ncrpRef: string;
  setNcrpRef: (val: string) => void;
  policeStation: string;
  setPoliceStation: (val: string) => void;
  narrative: string;
  setNarrative: (val: string) => void;
}

export const DossierTab: React.FC<DossierTabProps> = ({
  caseRecord,
  evidence,
  bankName,
  accountOrCardMasked,
  disputedAmount,
  incidentDate,
  bankPnoRef,
  setBankPnoRef,
  ncrpRef,
  setNcrpRef,
  policeStation,
  setPoliceStation,
  narrative,
  setNarrative,
}) => {
  const [copied, setCopied] = useState(false);
  const [activeAuthority, setActiveAuthority] = useState<"rbi" | "ncrp" | "police">("rbi");
  const [viewMode, setViewMode] = useState<"preview" | "markdown">("preview");

  const dossierContent = useMemo(() => {
    return DossierBuilder.generateOmbudsmanDossier({
      caseTitle: caseRecord?.title || "Disputed Unauthorized Electronic Banking Transactions",
      caseId: caseRecord?.id || "CASE-PENDING",
      bankName,
      accountOrCardMasked,
      disputedAmount,
      incidentDate,
      bankPnoRef,
      ncrpRef,
      policeStation,
      narrative,
      evidenceList: evidence,
    });
  }, [
    caseRecord,
    evidence,
    bankName,
    accountOrCardMasked,
    disputedAmount,
    incidentDate,
    bankPnoRef,
    ncrpRef,
    policeStation,
    narrative,
  ]);

  const copyDossier = () => {
    navigator.clipboard.writeText(dossierContent);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const downloadMarkdown = () => {
    const blob = new Blob([dossierContent], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `CaseOps_Ombudsman_Dossier_${caseRecord?.id || "draft"}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const printDossier = () => {
    window.print();
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[1fr_1.3fr] gap-6">
      {/* Control & Parameters Column */}
      <div className="space-y-6">
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex items-center gap-2.5 border-b border-slate-100 pb-4">
            <div className="p-2 rounded-lg bg-emerald-100 text-emerald-800">
              <FileSignature className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Statutory Escalation Dossier Builder
              </h2>
              <p className="text-xs text-slate-500">
                Formats formal legal complaint with SHA-256 exhibit tables
              </p>
            </div>
          </div>

          {/* Authority Selection Tabs */}
          <div className="mt-4 grid grid-cols-3 gap-1.5 p-1 bg-slate-100 rounded-xl text-xs font-semibold">
            <button
              type="button"
              onClick={() => setActiveAuthority("rbi")}
              className={`py-2 px-2 rounded-lg transition-all ${
                activeAuthority === "rbi"
                  ? "bg-white text-emerald-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              RBI Ombudsman
            </button>
            <button
              type="button"
              onClick={() => setActiveAuthority("ncrp")}
              className={`py-2 px-2 rounded-lg transition-all ${
                activeAuthority === "ncrp"
                  ? "bg-white text-emerald-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              NCRP 1930
            </button>
            <button
              type="button"
              onClick={() => setActiveAuthority("police")}
              className={`py-2 px-2 rounded-lg transition-all ${
                activeAuthority === "police"
                  ? "bg-white text-emerald-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Cyber Police
            </button>
          </div>

          <div className="mt-5 space-y-4 text-xs">
            {/* References */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Bank PNO / Grievance ID
                </label>
                <input
                  type="text"
                  placeholder="e.g. PNO-HDFC-2026-881239"
                  value={bankPnoRef}
                  onChange={e => setBankPnoRef(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 p-2 focus:border-emerald-600 focus:outline-hidden font-mono"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  NCRP Acknowledgment No.
                </label>
                <input
                  type="text"
                  placeholder="e.g. 327102600491823"
                  value={ncrpRef}
                  onChange={e => setNcrpRef(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 p-2 focus:border-emerald-600 focus:outline-hidden font-mono"
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Designated Cyber Police Station
              </label>
              <input
                type="text"
                placeholder="e.g. Cyber Crime Police Station, Jaipur Commissionerate"
                value={policeStation}
                onChange={e => setPoliceStation(e.target.value)}
                className="w-full rounded-lg border border-slate-300 p-2 focus:border-emerald-600 focus:outline-hidden"
              />
            </div>

            {/* Narrative Input */}
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Incident Chronology &amp; Facts Statement
              </label>
              <textarea
                rows={6}
                value={narrative}
                onChange={e => setNarrative(e.target.value)}
                placeholder="State chronology of unauthorized debits, immediate reporting to bank helpline within statutory window, and failure of bank to restore funds..."
                className="w-full rounded-lg border border-slate-300 p-2.5 leading-relaxed focus:border-emerald-600 focus:outline-hidden font-sans"
              />
              <p className="mt-1 text-[11px] text-slate-500">
                Any raw Aadhaar, PAN, phone, or card numbers entered here are automatically masked in compliance with DPDP Act 2023.
              </p>
            </div>
          </div>
        </section>
      </div>

      {/* Dossier Preview Column */}
      <div className="space-y-6">
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs flex flex-col h-full">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div className="flex items-center gap-2">
              <FileText className="h-5 w-5 text-emerald-800" />
              <h3 className="font-bold text-slate-900 text-sm">
                Generated Representation Document
              </h3>
            </div>

            {/* Actions Bar */}
            <div className="flex items-center gap-2">
              <div className="flex items-center bg-slate-100 rounded-lg p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setViewMode("preview")}
                  className={`px-2.5 py-1 rounded-md font-semibold transition-all ${
                    viewMode === "preview" ? "bg-white text-slate-900 shadow-xs" : "text-slate-600"
                  }`}
                >
                  Document
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("markdown")}
                  className={`px-2.5 py-1 rounded-md font-semibold transition-all ${
                    viewMode === "markdown" ? "bg-white text-slate-900 shadow-xs" : "text-slate-600"
                  }`}
                >
                  Markdown
                </button>
              </div>

              <button
                type="button"
                onClick={copyDossier}
                className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 shadow-xs"
                title="Copy formatted representation to clipboard"
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                ) : (
                  <Copy className="h-3.5 w-3.5 text-slate-500" />
                )}
                <span>{copied ? "Copied" : "Copy"}</span>
              </button>

              <button
                type="button"
                onClick={downloadMarkdown}
                className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 shadow-xs"
                title="Download as Markdown file"
              >
                <Download className="h-3.5 w-3.5 text-slate-500" />
                <span className="hidden sm:inline">.md</span>
              </button>

              <button
                type="button"
                onClick={printDossier}
                className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 shadow-xs"
                title="Print or export to PDF"
              >
                <Printer className="h-3.5 w-3.5 text-slate-500" />
              </button>
            </div>
          </div>

          {/* Document Content Box */}
          <div className="mt-4 flex-1 bg-slate-50/70 border border-slate-200 rounded-xl p-5 overflow-auto max-h-[580px]">
            {viewMode === "markdown" ? (
              <pre className="text-xs font-mono text-slate-800 whitespace-pre-wrap leading-relaxed select-all">
                {dossierContent}
              </pre>
            ) : (
              <div className="prose prose-sm max-w-none text-xs leading-relaxed text-slate-800 space-y-4">
                <div className="text-center border-b border-slate-200 pb-3">
                  <h4 className="font-bold text-sm tracking-tight text-slate-900 uppercase">
                    BEFORE THE RESERVE BANK OF INDIA INTEGRATED OMBUDSMAN
                  </h4>
                  <p className="text-[11px] text-slate-600 mt-0.5">
                    Filed under Clause 10(1) of the RBI Integrated Ombudsman Scheme, 2021
                  </p>
                </div>

                <div className="bg-white p-3.5 rounded-lg border border-slate-200 space-y-1">
                  <p><strong>Case File:</strong> {caseRecord?.title || "Unauthorized Debit Incident"}</p>
                  <p><strong>Case Reference:</strong> <span className="font-mono">{caseRecord?.id || "N/A"}</span></p>
                  <p><strong>Regulated Entity:</strong> {bankName || "Bank"}</p>
                  <p><strong>Disputed Amount:</strong> INR {disputedAmount || "0.00"}</p>
                  <p><strong>Incident Date:</strong> {incidentDate || "N/A"}</p>
                  <p><strong>Bank PNO ID:</strong> <span className="font-mono">{bankPnoRef || "Pending"}</span></p>
                  <p><strong>NCRP Ref:</strong> <span className="font-mono">{ncrpRef || "Pending"}</span></p>
                </div>

                <div className="bg-white p-3.5 rounded-lg border border-slate-200">
                  <h5 className="font-bold text-slate-900 mb-1.5">Statement of Facts (DPDP Masked):</h5>
                  <p className="text-slate-700 whitespace-pre-line leading-relaxed">
                    {narrative || "No incident narrative provided yet."}
                  </p>
                </div>

                <div className="bg-white p-3.5 rounded-lg border border-slate-200">
                  <h5 className="font-bold text-slate-900 mb-2">Cryptographic Evidence Manifest:</h5>
                  <div className="overflow-x-auto">
                    <table className="min-w-full text-[11px] border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200 text-left text-slate-500">
                          <th className="py-1">Exhibit</th>
                          <th className="py-1">Record ID</th>
                          <th className="py-1">Status</th>
                          <th className="py-1">SHA-256 Checksum</th>
                          <th className="py-1">Size</th>
                        </tr>
                      </thead>
                      <tbody>
                        {evidence.length ? (
                          evidence.map((ev, i) => (
                            <tr key={ev.id} className="border-b border-slate-100 font-mono text-[10px]">
                              <td className="py-1.5 font-sans font-semibold">Ex-{i + 1}</td>
                              <td className="py-1.5">{ev.id.slice(0, 8)}...</td>
                              <td className="py-1.5 text-emerald-700 font-bold uppercase">{ev.status}</td>
                              <td className="py-1.5 truncate max-w-[140px]">{ev.ciphertext_sha256.slice(0, 16)}...</td>
                              <td className="py-1.5 font-sans">{ev.ciphertext_bytes} B</td>
                            </tr>
                          ))
                        ) : (
                          <tr>
                            <td colSpan={5} className="py-2 text-center text-slate-400">
                              No exhibits attached
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="bg-emerald-50/60 border border-emerald-200 p-3.5 rounded-lg text-[11px]">
                  <p className="font-bold text-emerald-900 mb-1">Statutory Relief Sought:</p>
                  <p className="text-emerald-800">
                    Direct Regulated Entity to provide immediate full zero-liability credit of INR {disputedAmount || "disputed amount"} in strict accordance with RBI Circular DBR.No.Leg.BC.78/09.07.005/2017-18 and enforce prohibition of third-party coercive recovery.
                  </p>
                </div>
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
