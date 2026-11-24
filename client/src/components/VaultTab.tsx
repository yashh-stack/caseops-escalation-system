import React, { useState } from "react";
import {
  Lock,
  Unlock,
  Upload,
  FileCheck,
  AlertCircle,
  Copy,
  Check,
  Eye,
  EyeOff,
  Shield,
  File,
  HardDrive,
} from "lucide-react";
import { validateEvidenceFile, type FileValidationResult } from "@/lib/fileValidator";
import type { EvidenceRecord } from "@/lib/apiClient";

interface VaultTabProps {
  caseRecord: { id: string; title: string } | null;
  evidence: EvidenceRecord[];
  onUpload: (
    file: File,
    metadata: { source: string; description: string },
    passphrase: string
  ) => Promise<void>;
  onDecrypt: (item: EvidenceRecord, passphrase: string) => Promise<void>;
  busy: boolean;
}

export const VaultTab: React.FC<VaultTabProps> = ({
  caseRecord,
  evidence,
  onUpload,
  onDecrypt,
  busy,
}) => {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [validation, setValidation] = useState<FileValidationResult | null>(null);
  const [source, setSource] = useState("");
  const [description, setDescription] = useState("");
  const [passphrase, setPassphrase] = useState("");
  const [decryptPassphrase, setDecryptPassphrase] = useState("");
  const [showPassphrase, setShowPassphrase] = useState(false);
  const [copiedHash, setCopiedHash] = useState<string | null>(null);
  const [validating, setValidating] = useState(false);

  const handleFileChange = async (file: File | null) => {
    setSelectedFile(file);
    if (!file) {
      setValidation(null);
      return;
    }
    setValidating(true);
    try {
      const res = await validateEvidenceFile(file);
      setValidation(res);
    } catch {
      setValidation({
        valid: false,
        detectedMime: null,
        sizeFormatted: (file.size / 1024 / 1024).toFixed(2) + " MB",
        error: "Failed to read binary signature.",
      });
    } finally {
      setValidating(false);
    }
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile || !validation?.valid || passphrase.length < 12) return;
    await onUpload(selectedFile, { source, description }, passphrase);
    setSelectedFile(null);
    setValidation(null);
    setSource("");
    setDescription("");
  };

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedHash(id);
    setTimeout(() => setCopiedHash(null), 2000);
  };

  if (!caseRecord) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-xs">
        <Lock className="mx-auto h-10 w-10 text-slate-400" />
        <h3 className="mt-3 text-lg font-bold text-slate-900">
          No Active Case Selected
        </h3>
        <p className="mt-1 text-sm text-slate-500 max-w-md mx-auto">
          Please create or load an active case from the Overview tab before uploading encrypted evidence exhibits.
        </p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[1.1fr_.9fr] gap-6">
      {/* Upload & Encrypt Column */}
      <div className="space-y-6">
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-lg bg-emerald-100 text-emerald-800">
                <Lock className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900">
                  Zero-Knowledge Evidence Ingestion
                </h2>
                <p className="text-xs text-slate-500">
                  Web Crypto AES-256-GCM + PBKDF2 (600,000 iterations)
                </p>
              </div>
            </div>
            <span className="text-[11px] font-mono text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200 font-semibold">
              Client-Side Only
            </span>
          </div>

          <form onSubmit={handleFormSubmit} className="mt-5 space-y-4">
            {/* File Dropzone */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Evidence Document / Screenshot (Max 5.00 MB)
              </label>
              <div className="rounded-xl border-2 border-dashed border-slate-300 p-5 text-center hover:border-emerald-600 transition-colors bg-slate-50/50">
                <input
                  type="file"
                  id="evidence-file"
                  onChange={e => handleFileChange(e.target.files?.[0] ?? null)}
                  className="hidden"
                />
                <label
                  htmlFor="evidence-file"
                  className="cursor-pointer flex flex-col items-center"
                >
                  <Upload className="h-7 w-7 text-emerald-700 mb-2" />
                  <span className="text-xs font-semibold text-emerald-900 underline">
                    {selectedFile ? selectedFile.name : "Select or drop evidence file"}
                  </span>
                  <span className="text-[11px] text-slate-500 mt-1">
                    Allowed: %PDF genuine documents, PNG, JPEG
                  </span>
                </label>
              </div>

              {/* Live Binary Signature Inspector */}
              {validating && (
                <p className="mt-2 text-xs text-slate-500 animate-pulse">
                  Inspecting binary magic bytes...
                </p>
              )}

              {validation && (
                <div
                  className={`mt-2.5 rounded-lg p-2.5 text-xs flex items-center justify-between border ${
                    validation.valid
                      ? "bg-emerald-50 border-emerald-200 text-emerald-900"
                      : "bg-red-50 border-red-200 text-red-900"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    {validation.valid ? (
                      <FileCheck className="h-4 w-4 text-emerald-700 shrink-0" />
                    ) : (
                      <AlertCircle className="h-4 w-4 text-red-700 shrink-0" />
                    )}
                    <span>
                      {validation.valid
                        ? `Verified Magic Bytes: ${validation.detectedMime} (${validation.sizeFormatted})`
                        : validation.error}
                    </span>
                  </div>
                  {validation.valid && (
                    <span className="text-[10px] font-bold uppercase tracking-wider bg-emerald-200/60 px-1.5 py-0.5 rounded text-emerald-900">
                      Safe
                    </span>
                  )}
                </div>
              )}
            </div>

            {/* Source Category */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Source Document Category
              </label>
              <input
                type="text"
                required
                placeholder="e.g. HDFC NetBanking Statement PDF / NCRP SMS Confirmation"
                value={source}
                onChange={e => setSource(e.target.value)}
                className="w-full rounded-lg border border-slate-300 p-2.5 text-xs focus:border-emerald-600 focus:outline-hidden"
              />
            </div>

            {/* Neutral Description */}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Objective Description
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Unauthorized debit exhibit showing Txn Ref #88921"
                value={description}
                onChange={e => setDescription(e.target.value)}
                className="w-full rounded-lg border border-slate-300 p-2.5 text-xs focus:border-emerald-600 focus:outline-hidden"
              />
            </div>

            {/* Vault Passphrase */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-semibold text-slate-700">
                  Vault Passphrase (Min. 12 characters)
                </label>
                <span className="text-[11px] text-slate-500">
                  {passphrase.length}/12 chars
                </span>
              </div>
              <div className="relative">
                <input
                  type={showPassphrase ? "text" : "password"}
                  required
                  minLength={12}
                  placeholder="Enter strong 12+ character vault passphrase"
                  value={passphrase}
                  onChange={e => setPassphrase(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 p-2.5 pr-10 text-xs focus:border-emerald-600 focus:outline-hidden font-mono"
                />
                <button
                  type="button"
                  onClick={() => setShowPassphrase(!showPassphrase)}
                  className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-600"
                >
                  {showPassphrase ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
              <p className="mt-1 text-[11px] text-slate-500">
                Keys are derived in your browser via PBKDF2 (SHA-256). Passphrase is never transmitted or stored.
              </p>
            </div>

            <button
              type="submit"
              disabled={busy || !selectedFile || !validation?.valid || passphrase.length < 12}
              className="w-full rounded-lg bg-emerald-800 py-3 text-xs sm:text-sm font-semibold text-white hover:bg-emerald-900 transition-colors disabled:opacity-50 shadow-xs"
            >
              {busy ? "Encrypting with AES-256-GCM..." : "Encrypt & Upload to Private Vault"}
            </button>
          </form>
        </section>
      </div>

      {/* Vault Inventory Column */}
      <div className="space-y-6">
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <div className="flex items-center gap-2">
              <HardDrive className="h-5 w-5 text-slate-700" />
              <h2 className="text-base font-bold text-slate-900">
                Encrypted Vault Records
              </h2>
            </div>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-bold text-slate-700">
              {evidence.length} Exhibits
            </span>
          </div>

          {/* Global Decrypt Passphrase Input */}
          <div className="mt-4 rounded-xl bg-slate-50 border border-slate-200 p-3">
            <label className="block text-[11px] font-semibold text-slate-700 mb-1">
              Unlock Passphrase for Local Decryption
            </label>
            <input
              type="password"
              placeholder="Enter passphrase to decrypt and download"
              value={decryptPassphrase}
              onChange={e => setDecryptPassphrase(e.target.value)}
              className="w-full rounded-md border border-slate-300 p-1.5 text-xs font-mono focus:border-emerald-600 focus:outline-hidden"
            />
          </div>

          {/* Evidence Grid */}
          <div className="mt-4 space-y-3 max-h-[520px] overflow-y-auto pr-1">
            {evidence.length ? (
              evidence.map(item => (
                <div
                  key={item.id}
                  className="rounded-xl border border-slate-200 p-3.5 hover:border-slate-300 transition-all bg-white"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <File className="h-4 w-4 text-emerald-700 shrink-0" />
                      <span className="font-mono text-xs font-bold text-slate-900 truncate max-w-[170px]">
                        {item.id}
                      </span>
                    </div>
                    <span className="rounded bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 text-[10px] font-bold text-emerald-800 uppercase">
                      {item.status}
                    </span>
                  </div>

                  <div className="mt-2 flex items-center justify-between text-[11px] text-slate-500">
                    <span>
                      Ciphertext: {(item.ciphertext_bytes / 1024).toFixed(1)} KB
                    </span>
                    <span>
                      {new Date(item.created_at).toLocaleDateString()}
                    </span>
                  </div>

                  {/* SHA-256 checksum with copy */}
                  <div className="mt-2 flex items-center justify-between bg-slate-50 rounded px-2 py-1 text-[10px] font-mono text-slate-600 border border-slate-200/60">
                    <span className="truncate max-w-[220px]" title={item.ciphertext_sha256}>
                      SHA: {item.ciphertext_sha256}
                    </span>
                    <button
                      type="button"
                      onClick={() => copyToClipboard(item.ciphertext_sha256, item.id)}
                      className="ml-1 text-slate-500 hover:text-slate-900"
                      title="Copy SHA-256"
                    >
                      {copiedHash === item.id ? (
                        <Check className="h-3 w-3 text-emerald-600" />
                      ) : (
                        <Copy className="h-3 w-3" />
                      )}
                    </button>
                  </div>

                  {/* Decrypt Button */}
                  <button
                    type="button"
                    disabled={busy || item.status !== "available" || !decryptPassphrase}
                    onClick={() => onDecrypt(item, decryptPassphrase)}
                    className="mt-3 w-full flex items-center justify-center gap-1.5 rounded-lg border border-emerald-700 bg-emerald-50 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 transition-colors disabled:opacity-40"
                  >
                    <Unlock className="h-3.5 w-3.5" />
                    <span>Decrypt Locally &amp; Download</span>
                  </button>
                </div>
              ))
            ) : (
              <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-slate-500 text-xs">
                No exhibits uploaded to this case vault yet.
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
