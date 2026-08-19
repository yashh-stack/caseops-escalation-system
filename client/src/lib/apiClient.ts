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

const baseUrl = (
  import.meta.env.VITE_API_BASE_URL || "http://localhost:8000"
).replace(/\/$/, "");
export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string
  ) {
    super(message);
  }
}

export function apiFor(accessToken: string) {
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
