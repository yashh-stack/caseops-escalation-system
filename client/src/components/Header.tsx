import React from "react";
import {
  ShieldCheck,
  Database,
  Lock,
  Layers,
  Sparkles,
  LogOut,
  FolderOpen,
} from "lucide-react";
import type { CaseRecord } from "@/lib/apiClient";

interface HeaderProps {
  userEmail: string;
  isDemo: boolean;
  activeCase: CaseRecord | null;
  onSignOut: () => void;
  onLoadSample: () => void;
  activeTab: string;
  setActiveTab: (tab: string) => void;
}

export const Header: React.FC<HeaderProps> = ({
  userEmail,
  isDemo,
  activeCase,
  onSignOut,
  onLoadSample,
  activeTab,
  setActiveTab,
}) => {
  const navItems = [
    { id: "overview", label: "Overview & SLA", icon: Layers },
    { id: "vault", label: "Evidence Vault", icon: Lock },
    { id: "dossier", label: "Ombudsman Dossier", icon: ShieldCheck },
    { id: "redactor", label: "DPDP Redactor", icon: Sparkles },
    { id: "ledger", label: "Audit Ledger", icon: Database },
  ];

  return (
    <header className="border-b border-slate-200 bg-white/95 backdrop-blur-md sticky top-0 z-30 shadow-xs">
      {/* Top Banner */}
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 sm:px-6 py-3 border-b border-slate-100">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-800 to-teal-950 text-white shadow-md">
            <ShieldCheck className="h-6 w-6 text-emerald-300" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-base font-bold tracking-tight text-slate-900">
                CaseOps
              </span>
              <span className="rounded-md bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold tracking-wider text-emerald-800 uppercase">
                Zero-Knowledge Vault
              </span>
            </div>
            <p className="text-xs text-slate-500 hidden sm:block">
              India Cyber-Fraud Evidence Management &amp; RBI Escalation System
            </p>
          </div>
        </div>

        {/* Status badges & user control */}
        <div className="flex items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={onLoadSample}
            className="flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-100 transition-colors shadow-xs"
            title="Load realistic UPI fraud scenario with evidence & SLA tracking"
          >
            <Sparkles className="h-3.5 w-3.5 text-amber-600" />
            <span className="hidden md:inline">Sample Case</span>
          </button>

          <div className="flex items-center gap-1.5 rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs text-slate-700">
            <Database className="h-3.5 w-3.5 text-emerald-700" />
            <span className="hidden sm:inline font-medium">
              {isDemo ? "Offline Vault" : "Supabase Cloud"}
            </span>
          </div>

          <div className="hidden lg:flex items-center gap-1.5 rounded-lg bg-emerald-50 border border-emerald-200 px-2.5 py-1.5 text-xs text-emerald-800">
            <div className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
            <span className="font-medium">SHA-256 Ledger Active</span>
          </div>

          <div className="h-5 w-px bg-slate-200 hidden sm:block" />

          <div className="flex items-center gap-2 text-right">
            <span className="text-xs font-mono text-slate-600 hidden md:block max-w-[140px] truncate">
              {userEmail}
            </span>
            <button
              onClick={onSignOut}
              type="button"
              className="flex items-center gap-1 rounded-lg border border-slate-200 p-1.5 text-xs text-slate-600 hover:text-red-700 hover:border-red-200 hover:bg-red-50 transition-colors"
              title="Sign Out & Lock Vault"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline text-[11px] font-medium">Lock</span>
            </button>
          </div>
        </div>
      </div>

      {/* Navigation Bar */}
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 sm:px-6">
        <nav className="flex space-x-1 sm:space-x-2 py-2 overflow-x-auto no-scrollbar">
          {navItems.map(item => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                type="button"
                className={`flex items-center gap-2 px-3 py-2 text-xs sm:text-sm font-medium rounded-lg transition-all whitespace-nowrap ${
                  active
                    ? "bg-emerald-800 text-white shadow-xs"
                    : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
                }`}
              >
                <Icon className={`h-4 w-4 ${active ? "text-emerald-200" : "text-slate-500"}`} />
                {item.label}
              </button>
            );
          })}
        </nav>

        {activeCase && (
          <div className="hidden md:flex items-center gap-2 text-xs text-slate-500 py-2">
            <FolderOpen className="h-3.5 w-3.5 text-slate-400" />
            <span className="font-semibold text-slate-700 truncate max-w-[200px]">
              {activeCase.title}
            </span>
            <span className="font-mono text-[10px] text-slate-400">
              ({activeCase.id.slice(0, 12)}...)
            </span>
          </div>
        )}
      </div>
    </header>
  );
};
