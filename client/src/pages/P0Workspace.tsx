import React, { useEffect, useState } from "react";
import {
  apiFor,
  assertTicketIsFresh,
  downloadCiphertext,
  type EvidenceRecord,
  isBackendUnreachableError,
  type LedgerEvent,
  uploadCiphertext,
} from "@/lib/apiClient";
import {
  createEncryptedEvidenceEnvelope,
  decryptEvidenceEnvelope,
} from "@/lib/cryptoEnvelope";
import { useSupabaseAuth } from "@/contexts/SupabaseAuthContext";
import { Header } from "@/components/Header";
import { OverviewTab } from "@/components/OverviewTab";
import { VaultTab } from "@/components/VaultTab";
import { DossierTab } from "@/components/DossierTab";
import { RedactorTab } from "@/components/RedactorTab";
import { LedgerTab } from "@/components/LedgerTab";
import { AuthCard } from "@/components/AuthCard";
import { SAMPLE_SCENARIO } from "@/lib/sampleData";

export default function P0Workspace() {
  const {
    configured,
    loading,
    session,
    user,
    isDemo,
    sendMagicLink,
    signOut,
    signInDemo,
  } = useSupabaseAuth();

  // Navigation state
  const [activeTab, setActiveTab] = useState<string>("overview");

  // Auth form state
  const [authEmail, setAuthEmail] = useState("");
  const [authBusy, setAuthBusy] = useState(false);
  const [cooldownUntil, setCooldownUntil] = useState(0);
  const [now, setNow] = useState(Date.now());
  const cooldownSeconds = Math.max(0, Math.ceil((cooldownUntil - now) / 1000));

  // Case state
  const [caseRecord, setCaseRecord] = useState<{ id: string; title: string; status: string; created_at: string } | null>(null);
  const [caseTitle, setCaseTitle] = useState("Unauthorized UPI Incident #01");
  const [evidence, setEvidence] = useState<EvidenceRecord[]>([]);
  const [events, setEvents] = useState<LedgerEvent[]>([]);

  // Escalation & Dossier Parameters
  const [bankName, setBankName] = useState("HDFC Bank Ltd.");
  const [accountOrCardMasked, setAccountOrCardMasked] = useState("Savings A/c ending in ******4190");
  const [disputedAmount, setDisputedAmount] = useState("1,45,000.00");
  const [incidentDate, setIncidentDate] = useState("2026-10-20");
  const [bankFilingDate, setBankFilingDate] = useState(
    new Date(Date.now() - 31 * 24 * 60 * 60 * 1000).toISOString().split("T")[0]
  );
  const [bankIssuedRejection, setBankIssuedRejection] = useState(true);
  const [bankPnoRef, setBankPnoRef] = useState("PNO-HDFC-2026-881239");
  const [ncrpRef, setNcrpRef] = useState("327102600491823");
  const [policeStation, setPoliceStation] = useState("Cyber Crime Police Station, Jaipur Commissionerate");
  const [narrative, setNarrative] = useState(
    "On 20-Oct-2026 at 14:22 IST, three successive unauthorized UPI debit transactions totaling INR 1,45,000 were executed from my account to fraudster handle 'cyberfraud-gateway@ybl'. " +
    "No OTP was shared, nor was any screen-sharing application installed. Complainant's registered phone was +91 9829012345 and PAN is ABCDE1234F. " +
    "Aadhaar card 5544 3322 1100 was on file with bank. " +
    "Immediate complaint lodged via NCRP Portal (ref: 327102600491823) and bank helpline within 45 minutes (Interaction ID: 1-948172901). " +
    "Bank issued a formal rejection letter alleging customer negligence without providing IP/device forensic logs. " +
    "Hence, escalating to the RBI Integrated Ombudsman under Zero Liability guidelines."
  );

  // Global Toast Message
  const [toastMessage, setToastMessage] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (cooldownSeconds === 0) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [cooldownSeconds]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(prev => (prev === msg ? "" : prev));
    }, 4500);
  };

  const applySampleScenario = (notice: string) => {
    setCaseRecord(SAMPLE_SCENARIO.caseRecord);
    setEvidence(SAMPLE_SCENARIO.evidenceList);
    setEvents(SAMPLE_SCENARIO.events);
    setBankName(SAMPLE_SCENARIO.bankName);
    setAccountOrCardMasked(SAMPLE_SCENARIO.accountOrCardMasked);
    setDisputedAmount(SAMPLE_SCENARIO.disputedAmount);
    setIncidentDate(SAMPLE_SCENARIO.incidentDate);
    setBankFilingDate(SAMPLE_SCENARIO.bankFilingDate);
    setBankIssuedRejection(SAMPLE_SCENARIO.bankIssuedRejection);
    setBankPnoRef(SAMPLE_SCENARIO.bankPnoRef);
    setNcrpRef(SAMPLE_SCENARIO.ncrpRef);
    setPoliceStation(SAMPLE_SCENARIO.policeStation);
    setNarrative(SAMPLE_SCENARIO.narrative);
    showToast(notice);
  };

  async function refresh(activeCase = caseRecord) {
    if (!session) return;
    const api = apiFor(session.access_token);
    try {
      const nextCase = activeCase ?? (await api.activeCase());
      setCaseRecord(nextCase);
      if (nextCase) {
        const [nextEvidence, nextEvents] = await Promise.all([
          api.listEvidence(nextCase.id),
          api.listEvents(nextCase.id),
        ]);
        setEvidence(nextEvidence);
        setEvents(nextEvents);
      }
    } catch (err: unknown) {
      if (isBackendUnreachableError(err)) {
        applySampleScenario("Supabase unreachable — loaded deterministic in-memory sample escalation.");
        return;
      }
      showToast(err instanceof Error ? err.message : "Failed to load case data");
    }
  }

  useEffect(() => {
    if (session) {
      void refresh(null);
    }
  }, [session]);

  // Sample Case Loader
  const handleLoadSample = () => {
    applySampleScenario("Loaded Sample UPI Cyber Fraud Scenario with exhibits & statutory timeline.");
  };

  // Magic Link Submit
  const handleMagicLinkSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthBusy(true);
    try {
      await sendMagicLink(authEmail);
      setCooldownUntil(Date.now() + 60_000);
      setNow(Date.now());
      showToast(
        "Secure sign-in link sent. Open the link from your email; wait 60 seconds before requesting another."
      );
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Sign-in request failed.");
    } finally {
      setAuthBusy(false);
    }
  };

  // Create Case
  const handleCreateCase = async () => {
    if (!session || !caseTitle.trim()) return;
    setBusy(true);
    try {
      const created = await apiFor(session.access_token).createCase(caseTitle);
      await refresh(created);
      showToast("Protected case created and bound to tenant RLS boundary.");
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Case creation failed.");
    } finally {
      setBusy(false);
    }
  };

  // Upload Evidence
  const handleUploadEvidence = async (
    file: File,
    metadata: { source: string; description: string },
    passphrase: string
  ) => {
    if (!session || !caseRecord) return;
    setBusy(true);
    try {
      const envelope = await createEncryptedEvidenceEnvelope(
        file,
        metadata,
        passphrase
      );
      const api = apiFor(session.access_token);
      const ticket = await api.createUploadTicket({
        case_id: caseRecord.id,
        encryption_version: envelope.encryptionVersion,
        metadata_ciphertext_base64: envelope.metadataCiphertextBase64,
        metadata_iv_base64: envelope.metadataIvBase64,
        payload_iv_base64: envelope.payloadIvBase64,
        salt_base64: envelope.saltBase64,
        kdf_iterations: envelope.kdfIterations,
        ciphertext_sha256: envelope.ciphertextSha256,
        ciphertext_bytes: envelope.ciphertext.byteLength,
      });

      await uploadCiphertext(ticket, envelope.ciphertext);
      await api.finalizeEvidence(ticket.evidence_id, envelope.ciphertextSha256);
      await refresh(caseRecord);
      showToast("Evidence ciphertext stored in vault. SHA-256 hash-chained to ledger.");
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Encrypted upload failed.");
    } finally {
      setBusy(false);
    }
  };

  // Decrypt Evidence
  const handleDecryptEvidence = async (item: EvidenceRecord, passphrase: string) => {
    if (!session) return;
    setBusy(true);
    try {
      const ticket = await apiFor(session.access_token).downloadTicket(item.id);
      assertTicketIsFresh(ticket);
      const ciphertext = await downloadCiphertext(ticket);
      const opened = await decryptEvidenceEnvelope({
        ciphertext,
        metadataCiphertextBase64: item.metadata_ciphertext_base64,
        metadataIvBase64: item.metadata_iv_base64,
        payloadIvBase64: item.payload_iv_base64,
        saltBase64: item.salt_base64,
        expectedCiphertextSha256: item.ciphertext_sha256,
        passphrase,
      });

      const url = URL.createObjectURL(
        new Blob([opened.payload], { type: opened.metadata.mimeType })
      );
      const a = document.createElement("a");
      a.href = url;
      a.download = opened.metadata.fileName;
      a.click();
      URL.revokeObjectURL(url);
      showToast(`Locally decrypted ${opened.metadata.fileName} with verified SHA-256 checksum.`);
    } catch (error) {
      showToast(error instanceof Error ? error.message : "Decryption failed. Check passphrase.");
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <main className="min-h-screen bg-slate-900 flex items-center justify-center p-6 text-emerald-400">
        <div className="flex items-center gap-3">
          <div className="h-5 w-5 rounded-full border-2 border-emerald-400 border-t-transparent animate-spin" />
          <span className="text-sm font-semibold tracking-wide">
            Loading CaseOps Secure Workspace...
          </span>
        </div>
      </main>
    );
  }

  if (!user || !session) {
    return (
      <AuthCard
        email={authEmail}
        setEmail={setAuthEmail}
        onSendMagicLink={handleMagicLinkSubmit}
        onDemoSignIn={signInDemo}
        busy={authBusy}
        cooldownSeconds={cooldownSeconds}
        message={toastMessage}
        configured={configured}
      />
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col font-sans">
      <Header
        userEmail={user.email || "investigator@caseops.local"}
        isDemo={isDemo}
        activeCase={caseRecord}
        onSignOut={signOut}
        onLoadSample={handleLoadSample}
        activeTab={activeTab}
        setActiveTab={setActiveTab}
      />

      <main className="flex-1 mx-auto w-full max-w-7xl px-4 sm:px-6 py-6 sm:py-8">
        {activeTab === "overview" && (
          <OverviewTab
            caseRecord={caseRecord}
            evidence={evidence}
            events={events}
            bankFilingDate={bankFilingDate}
            setBankFilingDate={setBankFilingDate}
            bankIssuedRejection={bankIssuedRejection}
            setBankIssuedRejection={setBankIssuedRejection}
            disputedAmount={disputedAmount}
            setDisputedAmount={setDisputedAmount}
            bankName={bankName}
            setBankName={setBankName}
            caseTitle={caseTitle}
            setCaseTitle={setCaseTitle}
            onCreateCase={handleCreateCase}
            onNavigateTab={setActiveTab}
            busy={busy}
          />
        )}

        {activeTab === "vault" && (
          <VaultTab
            caseRecord={caseRecord}
            evidence={evidence}
            onUpload={handleUploadEvidence}
            onDecrypt={handleDecryptEvidence}
            busy={busy}
          />
        )}

        {activeTab === "dossier" && (
          <DossierTab
            caseRecord={caseRecord}
            evidence={evidence}
            bankName={bankName}
            accountOrCardMasked={accountOrCardMasked}
            disputedAmount={disputedAmount}
            incidentDate={incidentDate}
            bankPnoRef={bankPnoRef}
            setBankPnoRef={setBankPnoRef}
            ncrpRef={ncrpRef}
            setNcrpRef={setNcrpRef}
            policeStation={policeStation}
            setPoliceStation={setPoliceStation}
            narrative={narrative}
            setNarrative={setNarrative}
          />
        )}

        {activeTab === "redactor" && <RedactorTab />}

        {activeTab === "ledger" && (
          <LedgerTab events={events} caseId={caseRecord?.id || "N/A"} />
        )}
      </main>

      {/* Global Toast Notification */}
      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 max-w-md rounded-xl bg-slate-900 border border-slate-700/80 px-4 py-3 text-xs text-white shadow-xl backdrop-blur-md transition-all flex items-center justify-between gap-3 animate-in fade-in slide-in-from-bottom-3"
        >
          <span className="leading-relaxed">{toastMessage}</span>
          <button
            type="button"
            onClick={() => setToastMessage("")}
            className="text-slate-400 hover:text-white shrink-0 font-bold ml-2 text-sm"
          >
            ×
          </button>
        </div>
      )}
    </div>
  );
}
