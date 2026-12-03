export type CaseRecord = {
  id: string;
  title: string;
  status: string;
  created_at: string;
};
export type EvidenceRecord = {
  id: string;
  case_id: string;
  status: string;
  encryption_version: string;
  metadata_ciphertext_base64: string;
  metadata_iv_base64: string;
  payload_iv_base64: string;
  salt_base64: string;
  kdf_iterations: number;
  ciphertext_sha256: string;
  ciphertext_bytes: number;
  created_at: string;
};
export type LedgerEvent = {
  id: string;
  action: string;
  before_hash: string | null;
  after_hash: string | null;
  previous_event_hash: string | null;
  event_hash: string;
  occurred_at: string;
};
export type PrivateTicket = {
  expires_in_seconds: number;
  expires_at_epoch_ms: number;
};

function getEnvVar(key: string): string | undefined {
  if (typeof import.meta !== "undefined" && import.meta.env && import.meta.env[key]) {
    return import.meta.env[key];
  }
  if (typeof process !== "undefined" && process.env && process.env[key]) {
    return process.env[key];
  }
  return undefined;
}

const rawBaseUrl =
  getEnvVar("VITE_API_BASE_URL") ||
  getEnvVar("NEXT_PUBLIC_API_URL") ||
  getEnvVar("NEXT_PUBLIC_API_BASE_URL") ||
  "http://localhost:8000";

const baseUrl = rawBaseUrl.replace(/\/$/, "");

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string
  ) {
    super(message);
  }
}

export function isBackendUnreachableError(err: unknown): boolean {
  if (err instanceof ApiError) {
    return err.status >= 500;
  }
  if (err instanceof TypeError) {
    return true;
  }
  if (err instanceof Error) {
    const msg = err.message.toLowerCase();
    return (
      msg.includes("failed to fetch") ||
      msg.includes("networkerror") ||
      msg.includes("fetch failed") ||
      msg.includes("unavailable") ||
      msg.includes("unreachable")
    );
  }
  return false;
}

// In-memory demo store for offline/local verification mode
const demoStore = {
  activeCase: null as CaseRecord | null,
  evidence: new Map<string, EvidenceRecord>(),
  events: new Map<string, LedgerEvent[]>(),
  blobs: new Map<string, Uint8Array>(),
};

function sha256HexSync(text: string): string {
  let hash = 0;
  for (let i = 0; i < text.length; i++) {
    hash = (hash << 5) - hash + text.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash).toString(16).padStart(64, "0");
}

function mockApi(accessToken: string) {
  return {
    async activeCase(): Promise<CaseRecord | null> {
      return demoStore.activeCase;
    },
    async createCase(title: string): Promise<CaseRecord> {
      const caseRecord: CaseRecord = {
        id: "case-demo-" + Date.now().toString(36),
        title: title.trim() || "Local Verified Case",
        status: "active",
        created_at: new Date().toISOString(),
      };
      demoStore.activeCase = caseRecord;
      const initialEvent: LedgerEvent = {
        id: "event-demo-" + Date.now().toString(36),
        action: "case.created",
        before_hash: null,
        after_hash: sha256HexSync(caseRecord.id),
        previous_event_hash: null,
        event_hash: sha256HexSync(caseRecord.id + "_genesis"),
        occurred_at: new Date().toISOString(),
      };
      demoStore.events.set(caseRecord.id, [initialEvent]);
      return caseRecord;
    },
    async listEvidence(caseId: string): Promise<EvidenceRecord[]> {
      return Array.from(demoStore.evidence.values()).filter(
        item => item.case_id === caseId && item.status === "available"
      );
    },
    async createUploadTicket(payload: Record<string, unknown>) {
      const evidenceId = "ev-demo-" + Date.now().toString(36);
      const record: EvidenceRecord = {
        id: evidenceId,
        case_id: String(payload.case_id || demoStore.activeCase?.id || "demo-case"),
        status: "staging",
        encryption_version: String(payload.encryption_version || "caseops-pbkdf2-aes-gcm-2"),
        metadata_ciphertext_base64: String(payload.metadata_ciphertext_base64 || ""),
        metadata_iv_base64: String(payload.metadata_iv_base64 || ""),
        payload_iv_base64: String(payload.payload_iv_base64 || ""),
        salt_base64: String(payload.salt_base64 || ""),
        kdf_iterations: Number(payload.kdf_iterations || 600000),
        ciphertext_sha256: String(payload.ciphertext_sha256 || ""),
        ciphertext_bytes: Number(payload.ciphertext_bytes || 0),
        created_at: new Date().toISOString(),
      };
      demoStore.evidence.set(evidenceId, record);
      return {
        evidence_id: evidenceId,
        upload_url: `demo://upload/${evidenceId}`,
        upload_token: "demo-token",
        expires_in_seconds: 60,
        expires_at_epoch_ms: Date.now() + 60_000,
      };
    },
    async finalizeEvidence(evidenceId: string, ciphertextSha256: string): Promise<void> {
      const record = demoStore.evidence.get(evidenceId);
      if (!record) throw new ApiError(404, "Evidence staging record not found");
      if (record.ciphertext_sha256 !== ciphertextSha256) {
        throw new ApiError(409, "Ciphertext integrity mismatch");
      }
      record.status = "available";
      const caseEvents = demoStore.events.get(record.case_id) || [];
      const prevHash = caseEvents.length > 0 ? caseEvents[caseEvents.length - 1].event_hash : null;
      const newEvent: LedgerEvent = {
        id: "event-ev-" + Date.now().toString(36),
        action: "evidence.finalized",
        before_hash: prevHash,
        after_hash: ciphertextSha256,
        previous_event_hash: prevHash,
        event_hash: sha256HexSync(prevHash + ciphertextSha256),
        occurred_at: new Date().toISOString(),
      };
      caseEvents.push(newEvent);
      demoStore.events.set(record.case_id, caseEvents);
    },
    async downloadTicket(evidenceId: string) {
      const record = demoStore.evidence.get(evidenceId);
      if (!record || record.status !== "available") {
        throw new ApiError(404, "Evidence not found or not available");
      }
      return {
        download_url: `demo://download/${evidenceId}`,
        expires_in_seconds: 60,
        expires_at_epoch_ms: Date.now() + 60_000,
      };
    },
    async listEvents(caseId: string): Promise<LedgerEvent[]> {
      return demoStore.events.get(caseId) || [];
    },
  };
}

export function apiFor(accessToken: string) {
  // If demo token, return local mock implementation
  if (accessToken.startsWith("demo-")) {
    return mockApi(accessToken);
  }

  async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
    const response = await fetch(`${baseUrl}${path}`, {
      ...init,
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
        ...(init.headers ?? {}),
      },
    });
    if (!response.ok) {
      const body = await response.json().catch(() => ({}));
      throw new ApiError(response.status, body.detail || "Request denied");
    }
    if (response.status === 204) return undefined as T;
    return response.json() as Promise<T>;
  }
  return {
    activeCase: () => request<CaseRecord | null>("/v1/cases/active"),
    createCase: (title: string) =>
      request<CaseRecord>("/v1/cases", {
        method: "POST",
        body: JSON.stringify({ title }),
      }),
    listEvidence: (caseId: string) =>
      request<EvidenceRecord[]>(`/v1/cases/${caseId}/evidence`),
    createUploadTicket: (payload: Record<string, unknown>) =>
      request<
        {
          evidence_id: string;
          upload_url: string;
          upload_token?: string;
        } & PrivateTicket
      >("/v1/evidence/upload-ticket", {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    finalizeEvidence: (evidenceId: string, ciphertextSha256: string) =>
      request<void>(`/v1/evidence/${evidenceId}/finalize`, {
        method: "POST",
        body: JSON.stringify({ ciphertext_sha256: ciphertextSha256 }),
      }),
    downloadTicket: (evidenceId: string) =>
      request<{ download_url: string } & PrivateTicket>(
        `/v1/evidence/${evidenceId}/download-ticket`,
        { method: "POST" }
      ),
    listEvents: (caseId: string) =>
      request<LedgerEvent[]>(`/v1/cases/${caseId}/events`),
  };
}

export function assertTicketIsFresh(
  ticket: PrivateTicket,
  nowEpochMs = Date.now()
) {
  if (
    !Number.isSafeInteger(ticket.expires_at_epoch_ms) ||
    ticket.expires_at_epoch_ms <= nowEpochMs
  )
    throw new Error("Private evidence link expired. Request a new ticket.");
}

export async function uploadCiphertext(
  ticket: { upload_url: string; upload_token?: string } & PrivateTicket,
  ciphertext: Uint8Array
) {
  assertTicketIsFresh(ticket);

  if (ticket.upload_url.startsWith("demo://upload/")) {
    const evidenceId = ticket.upload_url.replace("demo://upload/", "");
    demoStore.blobs.set(evidenceId, ciphertext);
    return;
  }

  const url =
    ticket.upload_token && !ticket.upload_url.includes("token=")
      ? `${ticket.upload_url}${ticket.upload_url.includes("?") ? "&" : "?"}token=${encodeURIComponent(ticket.upload_token)}`
      : ticket.upload_url;
  const response = await fetch(url, {
    method: "PUT",
    headers: { "Content-Type": "application/octet-stream" },
    body: Uint8Array.from(ciphertext).buffer as ArrayBuffer,
  });
  if (!response.ok) throw new Error("Private ciphertext upload failed.");
}

export async function downloadCiphertext(
  ticket: { download_url: string } & PrivateTicket
): Promise<Uint8Array> {
  assertTicketIsFresh(ticket);

  if (ticket.download_url.startsWith("demo://download/")) {
    const evidenceId = ticket.download_url.replace("demo://download/", "");
    const blob = demoStore.blobs.get(evidenceId);
    if (!blob) throw new Error("Private demo ciphertext not found.");
    return blob;
  }

  const response = await fetch(ticket.download_url);
  if (!response.ok) throw new Error("Private ciphertext download failed.");
  return new Uint8Array(await response.arrayBuffer());
}
