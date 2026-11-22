import {
  apiFor,
  assertTicketIsFresh,
  downloadCiphertext,
  type EvidenceRecord,
  type LedgerEvent,
  uploadCiphertext,
} from "@/lib/apiClient";
import {
  createEncryptedEvidenceEnvelope,
  decryptEvidenceEnvelope,
} from "@/lib/cryptoEnvelope";
import { useSupabaseAuth } from "@/contexts/SupabaseAuthContext";
import { useEffect, useState } from "react";

type CaseState = {
  id: string;
  title: string;
  status: string;
  created_at: string;
} | null;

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
  const [email, setEmail] = useState("");
  const [caseTitle, setCaseTitle] = useState("Protected Case 01");
  const [caseRecord, setCaseRecord] = useState<CaseState>(null);
  const [evidence, setEvidence] = useState<EvidenceRecord[]>([]);
  const [events, setEvents] = useState<LedgerEvent[]>([]);
  const [file, setFile] = useState<File | null>(null);
  const [source, setSource] = useState("");
  const [description, setDescription] = useState("");
  const [passphrase, setPassphrase] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [cooldownUntil, setCooldownUntil] = useState(0);
  const [now, setNow] = useState(Date.now());
  const cooldownSeconds = Math.max(0, Math.ceil((cooldownUntil - now) / 1000));

  useEffect(() => {
    if (cooldownSeconds === 0) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1_000);
    return () => window.clearInterval(timer);
  }, [cooldownSeconds]);

  async function refresh(activeCase = caseRecord) {
    if (!session) return;
    const api = apiFor(session.access_token);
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
  }

  useEffect(() => {
    if (session) void refresh(null).catch(error => setMessage(error.message));
  }, [session]);

  if (!configured && !session) {
    return <SetupCard onDemoSignIn={() => signInDemo()} />;
  }

  if (loading) return <main className="p-8">Loading secure session…</main>;

  if (!user || !session) {
    return (
      <main className="mx-auto flex min-h-screen max-w-md items-center p-6">
        <form
          className="w-full rounded-2xl border bg-white p-6 shadow-sm"
          onSubmit={async event => {
            event.preventDefault();
            setBusy(true);
            try {
              await sendMagicLink(email);
              setCooldownUntil(Date.now() + 60_000);
              setNow(Date.now());
              setMessage(
                "Secure sign-in link sent. Open it in this browser; wait 60 seconds before requesting another link."
              );
            } catch (error) {
              const detail =
                error instanceof Error
                  ? error.message
                  : "Sign-in request failed.";
              if (detail.includes("over_email_send_rate_limit")) {
                setCooldownUntil(Date.now() + 60_000);
                setNow(Date.now());
                setMessage(
                  "Supabase rate-limited this email. Wait 60 seconds, then request one new link. If the opened link is blocked, allow this app URL in Supabase Auth → URL Configuration."
                );
              } else {
                setMessage(detail);
              }
            } finally {
              setBusy(false);
            }
          }}
        >
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-[.18em] text-emerald-700">
              CaseOps P0
            </p>
            <span className="text-xs font-mono text-slate-400">v1.0.0</span>
          </div>
          <h1 className="mt-2 text-2xl font-semibold">
            Private case workspace
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Sign in with a Supabase magic link. Anonymous access is blocked.
          </p>
          <label className="mt-6 block text-sm font-medium">
            Email
            <input
              className="mt-1 w-full rounded-lg border p-2"
              value={email}
              onChange={event => setEmail(event.target.value)}
              required
              type="email"
              autoComplete="email"
              placeholder="investigator@agency.gov.in"
            />
          </label>
          <button
            className="mt-4 w-full rounded-lg bg-emerald-800 px-4 py-2 font-medium text-white disabled:opacity-50 hover:bg-emerald-900 transition-colors"
            disabled={busy || cooldownSeconds > 0}
          >
            {busy
              ? "Sending…"
              : cooldownSeconds > 0
                ? `Retry in ${cooldownSeconds}s`
                : "Send secure sign-in link"}
          </button>

          <div className="mt-6 border-t pt-4">
            <p className="text-xs text-slate-500 mb-2">
              Offline or developer testing:
            </p>
            <button
              type="button"
              onClick={() => signInDemo(email || "investigator@caseops.local")}
              className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 transition-colors"
            >
              Start Local Verification Session (Offline Vault Mode)
            </button>
          </div>

          {message && (
            <div
              className="mt-4 rounded-lg bg-amber-50 border border-amber-200 p-3 text-xs text-slate-800 whitespace-pre-line"
              role="status"
            >
              {message}
            </div>
          )}
        </form>
      </main>
    );
  }

  const createCase = async () => {
    setBusy(true);
    try {
      const created = await apiFor(session.access_token).createCase(caseTitle);
      await refresh(created);
      setMessage("Protected case created and ledgered.");
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Case creation failed."
      );
    } finally {
      setBusy(false);
    }
  };

  const upload = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!caseRecord || !file) return;
    setBusy(true);
    try {
      const envelope = await createEncryptedEvidenceEnvelope(
        file,
        { source, description },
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
      setFile(null);
      setSource("");
      setDescription("");
      setPassphrase("");
      await refresh(caseRecord);
      setMessage(
        "Ciphertext uploaded to private storage; plaintext and metadata never left the browser."
      );
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Encrypted upload failed."
      );
    } finally {
      setBusy(false);
    }
  };

  const download = async (item: EvidenceRecord) => {
    if (!passphrase) {
      setMessage(
        "Enter the vault passphrase before unlocking an evidence record."
      );
      return;
    }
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
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = opened.metadata.fileName;
      anchor.click();
      URL.revokeObjectURL(url);
      setMessage(`Local decrypt completed for ${opened.metadata.fileName}.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Unlock failed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <div>
            <div className="flex items-center gap-2">
              <p className="text-xs font-semibold uppercase tracking-[.18em] text-emerald-700">
                CaseOps P0 / FastAPI + Supabase
              </p>
              {isDemo && (
                <span className="rounded bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800 uppercase tracking-wider">
                  Offline Vault Mode
                </span>
              )}
            </div>
            <h1 className="text-xl font-semibold">
              Encrypted evidence foundation
            </h1>
          </div>
          <div className="text-right text-sm">
            <p className="font-mono text-xs text-slate-600">{user.email}</p>
            <button
              className="text-xs text-emerald-800 underline hover:text-emerald-950 font-medium"
              onClick={() => void signOut()}
            >
              Sign out
            </button>
          </div>
        </div>
      </header>
      <section className="mx-auto grid max-w-6xl gap-6 p-6 lg:grid-cols-[1.1fr_.9fr]">
        <div className="space-y-6">
          <section className="rounded-2xl border bg-white p-6 shadow-sm">
            <h2 className="font-semibold">1. Case ownership boundary</h2>
            {caseRecord ? (
              <div className="mt-3">
                <p className="text-lg font-medium">{caseRecord.title}</p>
                <p className="text-sm font-mono text-slate-600">
                  Case ID: {caseRecord.id}
                </p>
              </div>
            ) : (
              <div className="mt-4 flex gap-2">
                <input
                  className="min-w-0 flex-1 rounded-lg border p-2 text-sm"
                  value={caseTitle}
                  onChange={event => setCaseTitle(event.target.value)}
                />
                <button
                  className="rounded-lg bg-emerald-800 px-4 py-2 text-sm font-medium text-white disabled:opacity-50 hover:bg-emerald-900 transition-colors"
                  disabled={busy}
                  onClick={() => void createCase()}
                >
                  Create case
                </button>
              </div>
            )}
          </section>
          {caseRecord && (
            <form
              className="rounded-2xl border bg-white p-6 shadow-sm"
              onSubmit={upload}
            >
              <h2 className="font-semibold">
                2. Encrypt before private upload
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Filename, source, description, MIME type, and file bytes are
                encrypted locally. The server receives only ciphertext and
                cryptographic envelope fields.
              </p>
              <div className="mt-4 grid gap-3">
                <label className="text-sm font-medium">
                  Evidence file
                  <input
                    className="mt-1 block w-full text-sm file:mr-3 file:rounded-md file:border-0 file:bg-slate-100 file:px-3 file:py-1.5 file:text-xs file:font-medium hover:file:bg-slate-200"
                    type="file"
                    required
                    onChange={event => setFile(event.target.files?.[0] ?? null)}
                  />
                </label>
                <label className="text-sm font-medium">
                  Source
                  <input
                    className="mt-1 w-full rounded-lg border p-2 text-sm"
                    required
                    value={source}
                    placeholder="e.g. Bank Statement / NCRP SMS"
                    onChange={event => setSource(event.target.value)}
                  />
                </label>
                <label className="text-sm font-medium">
                  Neutral description
                  <input
                    className="mt-1 w-full rounded-lg border p-2 text-sm"
                    required
                    value={description}
                    placeholder="e.g. Unauthorized debit transaction exhibit"
                    onChange={event => setDescription(event.target.value)}
                  />
                </label>
                <label className="text-sm font-medium">
                  Vault passphrase (minimum 12 chars)
                  <input
                    className="mt-1 w-full rounded-lg border p-2 text-sm"
                    required
                    minLength={12}
                    value={passphrase}
                    type="password"
                    autoComplete="new-password"
                    placeholder="Enter min 12-char vault passphrase"
                    onChange={event => setPassphrase(event.target.value)}
                  />
                </label>
                <button
                  className="rounded-lg bg-emerald-800 px-4 py-2 font-medium text-white disabled:opacity-50 hover:bg-emerald-900 transition-colors"
                  disabled={busy || !file}
                >
                  {busy ? "Processing…" : "Encrypt and upload ciphertext"}
                </button>
              </div>
            </form>
          )}
        </div>
        <div className="space-y-6">
          <section className="rounded-2xl border bg-white p-6 shadow-sm">
            <h2 className="font-semibold">Private evidence</h2>
            <p className="mt-1 text-sm text-slate-600">
              No public storage-key route exists. A session-checked ticket is
              generated per evidence ID.
            </p>
            <div className="mt-4 space-y-2">
              {evidence.length ? (
                evidence.map(item => (
                  <div className="rounded-lg border p-3" key={item.id}>
                    <p className="font-mono text-xs text-slate-700">{item.id}</p>
                    <p className="mt-1 text-xs text-slate-500">
                      Status: <span className="font-medium text-emerald-700">{item.status}</span> · {item.ciphertext_bytes.toLocaleString()}{" "}
                      encrypted bytes
                    </p>
                    <button
                      className="mt-2 text-xs font-medium text-emerald-800 underline disabled:opacity-50"
                      disabled={busy || item.status !== "available"}
                      onClick={() => void download(item)}
                    >
                      Decrypt locally with passphrase
                    </button>
                  </div>
                ))
              ) : (
                <p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-600">
                  No evidence records yet.
                </p>
              )}
            </div>
          </section>
          <section className="rounded-2xl border bg-white p-6 shadow-sm">
            <h2 className="font-semibold">Immutable ledger</h2>
            <p className="mt-1 text-sm text-slate-600">
              Each event stores actor, action, before/after hashes, previous
              hash, timestamp, and event hash.
            </p>
            <div className="mt-4 max-h-64 space-y-2 overflow-auto">
              {events.length ? (
                events.map(event => (
                  <div className="rounded-lg border p-3 text-xs" key={event.id}>
                    <div className="flex items-center justify-between">
                      <p className="font-medium text-slate-800">{event.action}</p>
                      <span className="text-[10px] text-slate-400">
                        {new Date(event.occurred_at).toLocaleTimeString()}
                      </span>
                    </div>
                    <p className="mt-1 font-mono break-all text-[11px] text-slate-500">
                      Hash: {event.event_hash}
                    </p>
                  </div>
                ))
              ) : (
                <p className="rounded-lg bg-slate-50 p-3 text-sm text-slate-600">
                  The first case action creates the chain.
                </p>
              )}
            </div>
          </section>
        </div>
      </section>
      {message && (
        <div
          className="fixed bottom-4 left-1/2 w-[min(92vw,680px)] -translate-x-1/2 rounded-lg bg-slate-900 px-4 py-3 text-sm text-white shadow-lg"
          role="status"
        >
          {message}
        </div>
      )}
    </main>
  );
}

function SetupCard({ onDemoSignIn }: { onDemoSignIn?: () => void }) {
  return (
    <main className="mx-auto flex min-h-screen max-w-xl items-center p-6">
      <section className="rounded-2xl border bg-white p-6 shadow-sm">
        <p className="text-xs font-semibold uppercase tracking-[.18em] text-amber-700">
          Configuration Required
        </p>
        <h1 className="mt-2 text-2xl font-semibold">
          Supabase browser variables are not configured
        </h1>
        <p className="mt-3 text-sm text-slate-600">
          Set <code className="bg-slate-100 px-1 py-0.5 rounded text-xs font-mono">VITE_SUPABASE_URL</code> (or <code className="bg-slate-100 px-1 py-0.5 rounded text-xs font-mono">NEXT_PUBLIC_SUPABASE_URL</code>) and <code className="bg-slate-100 px-1 py-0.5 rounded text-xs font-mono">VITE_SUPABASE_PUBLISHABLE_KEY</code> in your environment before enabling cloud auth.
        </p>

        {onDemoSignIn && (
          <div className="mt-6 border-t pt-4">
            <p className="text-xs text-slate-500 mb-2">
              Local Development & Verification Mode:
            </p>
            <button
              onClick={onDemoSignIn}
              type="button"
              className="rounded-lg border border-emerald-700 bg-emerald-50 px-4 py-2 text-sm font-medium text-emerald-800 hover:bg-emerald-100 transition-colors"
            >
              Continue in Local Verification Session (Offline Vault)
            </button>
          </div>
        )}
      </section>
    </main>
  );
}
