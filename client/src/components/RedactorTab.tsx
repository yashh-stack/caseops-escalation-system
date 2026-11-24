import React, { useState, useMemo } from "react";
import {
  Sparkles,
  Shield,
  Copy,
  Check,
  RotateCcw,
  Eye,
  FileCheck2,
  HelpCircle,
} from "lucide-react";
import { PiiMasker } from "@/lib/piiMasker";

const PRESETS = [
  {
    title: "UPI Phishing Narrative",
    text: "Received SMS stating electricity bill overdue. Paid via UPI handle fraudster-power@ybl from my mobile +91 9829012345. Immediately an unauthorized debit of Rs. 45,000 occurred from A/c 50100491823419. My PAN is ABCDE1234F and Aadhaar is 5544 3322 1100.",
  },
  {
    title: "Credit Card International Charge",
    text: "My credit card 4111 2222 3333 4444 was charged for $890 on an overseas portal without OTP. Called bank helpline at +91 9988776655. They asked for my PAN ABCDE9999K and Aadhaar 9988 7766 5544 to log the complaint.",
  },
  {
    title: "SIM Swap & Banking Freeze",
    text: "SIM card with phone +91 9876543210 stopped working. Attacker linked UPI ID fake-merchant@okhdfcbank and drained savings account 001122334455 ending in 4455. Aadhaar 1234 5678 9012 was used for fraudulent re-KYC.",
  },
];

export const RedactorTab: React.FC = () => {
  const [inputText, setInputText] = useState(PRESETS[0].text);
  const [copied, setCopied] = useState(false);

  const { sanitized, stats } = useMemo(() => {
    return PiiMasker.sanitizeAll(inputText);
  }, [inputText]);

  const copySanitized = () => {
    navigator.clipboard.writeText(sanitized);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const totalMasked =
    stats.aadhaarCount +
    stats.panCount +
    stats.cardCount +
    stats.mobileCount +
    stats.upiCount +
    stats.accountCount;

  return (
    <div className="space-y-6">
      {/* Redactor Banner */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 pb-5">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-amber-100 text-amber-800">
              <Sparkles className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900">
                DPDP Act 2023 Indian PII Redactor &amp; Scrubber
              </h2>
              <p className="text-xs text-slate-500">
                Data Minimization per Digital Personal Data Protection Act &amp; UIDAI Circulars
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-600 hidden sm:inline">
              Sample Presets:
            </span>
            <div className="flex gap-1.5 flex-wrap">
              {PRESETS.map((p, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setInputText(p.text)}
                  className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100 transition-colors"
                >
                  Preset {idx + 1}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Live Metrics Row */}
        <div className="mt-5 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3 text-center">
            <span className="text-[10px] uppercase font-bold text-slate-500">
              Aadhaar (UID)
            </span>
            <p className="text-lg font-bold text-slate-900 mt-1 font-mono">
              {stats.aadhaarCount}
            </p>
            <span className="text-[10px] text-emerald-700 font-mono">
              XXXXXXXX1234
            </span>
          </div>

          <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3 text-center">
            <span className="text-[10px] uppercase font-bold text-slate-500">
              PAN Cards
            </span>
            <p className="text-lg font-bold text-slate-900 mt-1 font-mono">
              {stats.panCount}
            </p>
            <span className="text-[10px] text-emerald-700 font-mono">
              AB***K
            </span>
          </div>

          <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3 text-center">
            <span className="text-[10px] uppercase font-bold text-slate-500">
              Credit/Debit
            </span>
            <p className="text-lg font-bold text-slate-900 mt-1 font-mono">
              {stats.cardCount}
            </p>
            <span className="text-[10px] text-emerald-700 font-mono">
              ****-****-****-4444
            </span>
          </div>

          <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3 text-center">
            <span className="text-[10px] uppercase font-bold text-slate-500">
              Mobile Numbers
            </span>
            <p className="text-lg font-bold text-slate-900 mt-1 font-mono">
              {stats.mobileCount}
            </p>
            <span className="text-[10px] text-emerald-700 font-mono">
              +91 ******1234
            </span>
          </div>

          <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3 text-center">
            <span className="text-[10px] uppercase font-bold text-slate-500">
              UPI Handles
            </span>
            <p className="text-lg font-bold text-slate-900 mt-1 font-mono">
              {stats.upiCount}
            </p>
            <span className="text-[10px] text-emerald-700 font-mono">
              u***@bank
            </span>
          </div>

          <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3 text-center">
            <span className="text-[10px] uppercase font-bold text-slate-500">
              Total Redacted
            </span>
            <p className="text-lg font-bold text-emerald-700 mt-1 font-mono">
              {totalMasked}
            </p>
            <span className="text-[10px] text-slate-500">identifiers</span>
          </div>
        </div>
      </section>

      {/* Side-by-Side Live Scrubber */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Input Text Box */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs flex flex-col">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-red-500" />
              <h3 className="font-bold text-slate-900 text-xs sm:text-sm">
                Raw Complainant Narrative (Unsanitized)
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setInputText("")}
              className="text-xs text-slate-400 hover:text-slate-600 flex items-center gap-1"
            >
              <RotateCcw className="h-3 w-3" />
              <span>Clear</span>
            </button>
          </div>

          <textarea
            rows={10}
            value={inputText}
            onChange={e => setInputText(e.target.value)}
            placeholder="Paste draft email, police complaint, or narrative here with real PAN, Aadhaar, cards, or mobile numbers..."
            className="mt-3 w-full flex-1 rounded-xl border border-slate-200 p-3 text-xs leading-relaxed font-sans focus:border-emerald-600 focus:outline-hidden"
          />
          <p className="mt-2 text-[11px] text-slate-400">
            Never upload or transmit raw personal identifiers without DPDP minimization.
          </p>
        </div>

        {/* Sanitized Output Box */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs flex flex-col">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              <h3 className="font-bold text-slate-900 text-xs sm:text-sm">
                DPDP Sanitized Output (Safe for Submission)
              </h3>
            </div>
            <button
              type="button"
              onClick={copySanitized}
              className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-emerald-800 hover:bg-emerald-50 transition-colors shadow-xs"
            >
              {copied ? (
                <Check className="h-3.5 w-3.5 text-emerald-600" />
              ) : (
                <Copy className="h-3.5 w-3.5 text-slate-500" />
              )}
              <span>{copied ? "Copied" : "Copy Sanitized"}</span>
            </button>
          </div>

          <div className="mt-3 flex-1 rounded-xl bg-slate-50/70 border border-slate-200 p-3.5 text-xs leading-relaxed text-slate-800 whitespace-pre-wrap font-sans overflow-auto max-h-[300px]">
            {sanitized || "Type or paste narrative in the left pane to view real-time sanitization."}
          </div>

          <div className="mt-3 flex items-center gap-2 text-[11px] text-emerald-800 bg-emerald-50/60 p-2.5 rounded-lg border border-emerald-200/80">
            <FileCheck2 className="h-4 w-4 shrink-0 text-emerald-700" />
            <span>
              Preserves legal auditability while eliminating unauthorized disclosure risk under DPDP Act 2023.
            </span>
          </div>
        </div>
      </section>
    </div>
  );
};
