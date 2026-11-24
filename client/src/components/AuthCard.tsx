import React, { useState } from "react";
import {
  ShieldCheck,
  Lock,
  Mail,
  ArrowRight,
  Database,
  Sparkles,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";

interface AuthCardProps {
  email: string;
  setEmail: (email: string) => void;
  onSendMagicLink: (e: React.FormEvent) => void;
  onDemoSignIn: (email?: string) => void;
  busy: boolean;
  cooldownSeconds: number;
  message: string;
  configured: boolean;
}

export const AuthCard: React.FC<AuthCardProps> = ({
  email,
  setEmail,
  onSendMagicLink,
  onDemoSignIn,
  busy,
  cooldownSeconds,
  message,
  configured,
}) => {
  const [activeTab, setActiveTab] = useState<"magic" | "demo">(
    configured ? "magic" : "demo"
  );

  return (
    <main className="min-h-screen bg-gradient-to-br from-slate-900 via-emerald-950 to-slate-900 flex items-center justify-center p-4 sm:p-6 text-slate-100">
      <div className="w-full max-w-md">
        {/* Brand Card */}
        <div className="rounded-3xl border border-emerald-900/50 bg-slate-900/90 backdrop-blur-xl p-6 sm:p-8 shadow-2xl shadow-emerald-950/60">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-700 text-slate-950 shadow-md">
              <ShieldCheck className="h-6 w-6 text-slate-950" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-bold tracking-tight text-white">
                  CaseOps
                </h1>
                <span className="rounded bg-emerald-900/60 border border-emerald-700/50 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300 uppercase tracking-wider">
                  Vault P0
                </span>
              </div>
              <p className="text-xs text-emerald-400/80">
                India Cyber-Fraud Evidence Management &amp; Escalation System
              </p>
            </div>
          </div>

          <p className="mt-4 text-xs text-slate-300 leading-relaxed border-t border-slate-800/80 pt-4">
            Zero-knowledge client encrypted vault with PBKDF2 (600,000 rounds), tamper-evident SHA-256 event chaining, and DPDP Act data minimization.
          </p>

          {/* Dual Mode Switcher */}
          <div className="mt-6 grid grid-cols-2 gap-1.5 p-1 bg-slate-950/60 rounded-xl text-xs font-semibold border border-slate-800">
            <button
              type="button"
              onClick={() => setActiveTab("magic")}
              className={`py-2 px-3 rounded-lg transition-all ${
                activeTab === "magic"
                  ? "bg-emerald-800 text-white shadow-xs"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              Supabase Magic Link
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("demo")}
              className={`py-2 px-3 rounded-lg transition-all ${
                activeTab === "demo"
                  ? "bg-emerald-800 text-white shadow-xs"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              Offline Vault Mode
            </button>
          </div>

          {activeTab === "magic" ? (
            <form onSubmit={onSendMagicLink} className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Authorized Investigator / Victim Email
                </label>
                <div className="relative">
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    placeholder="investigator@agency.gov.in"
                    className="w-full rounded-xl border border-slate-700 bg-slate-950/80 p-3 pl-10 text-xs text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-hidden font-sans"
                  />
                  <Mail className="absolute left-3 top-3 h-4 w-4 text-slate-500" />
                </div>
              </div>

              <button
                type="submit"
                disabled={busy || cooldownSeconds > 0}
                className="w-full rounded-xl bg-gradient-to-r from-emerald-600 to-teal-700 py-3 text-xs sm:text-sm font-semibold text-white hover:from-emerald-500 hover:to-teal-600 transition-all disabled:opacity-50 shadow-md shadow-emerald-950 flex items-center justify-center gap-2 cursor-pointer"
              >
                {busy
                  ? "Sending Secure Magic Link..."
                  : cooldownSeconds > 0
                    ? `Retry in ${cooldownSeconds}s`
                    : "Send Secure Magic Link"}
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>
          ) : (
            <div className="mt-5 space-y-4">
              <div className="rounded-xl border border-emerald-900/40 bg-emerald-950/20 p-3.5 text-xs text-emerald-200 space-y-1.5 leading-relaxed">
                <div className="flex items-center gap-2 font-bold text-emerald-300">
                  <Sparkles className="h-4 w-4 text-emerald-400" />
                  Local Development &amp; Offline Session
                </div>
                <p className="text-[11px] text-slate-300">
                  Operate client-side Web Crypto AES-256-GCM encryption, statutory SLA clock, DPDP redactor, and dossier generation with zero cloud network dependencies.
                </p>
              </div>

              <button
                type="button"
                onClick={() => onDemoSignIn(email || "investigator@caseops.local")}
                className="w-full rounded-xl bg-gradient-to-r from-teal-700 to-emerald-700 py-3 text-xs sm:text-sm font-semibold text-white hover:from-teal-600 hover:to-emerald-600 transition-all shadow-md shadow-emerald-950 flex items-center justify-center gap-2 cursor-pointer"
              >
                <Lock className="h-4 w-4 text-emerald-300" />
                <span>Enter Offline Verification Session</span>
              </button>
            </div>
          )}

          {/* Diagnostic Messages */}
          {message && (
            <div
              className="mt-4 rounded-xl bg-amber-950/60 border border-amber-800/80 p-3.5 text-xs text-amber-200 whitespace-pre-line leading-relaxed"
              role="status"
            >
              {message}
            </div>
          )}

          {/* Security Assurances */}
          <div className="mt-6 border-t border-slate-800/80 pt-4 grid grid-cols-2 gap-2 text-[11px] text-slate-400">
            <div className="flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
              <span>Zero-Knowledge</span>
            </div>
            <div className="flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
              <span>DPDP Act 2023 Compliant</span>
            </div>
            <div className="flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
              <span>RBI Integrated Ombudsman</span>
            </div>
            <div className="flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
              <span>SHA-256 Tamper Evident</span>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
};
