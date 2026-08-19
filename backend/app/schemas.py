from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, Field

SHA256_PATTERN = r"^[a-f0-9]{64}$"


class CreateCaseRequest(BaseModel):
    title: str = Field(min_length=3, max_length=180)


class CreateEvidenceTicketRequest(BaseModel):
    case_id: UUID
    encryption_version: str = Field(min_length=3, max_length=64)
    metadata_ciphertext_base64: str = Field(min_length=24, max_length=4_000_000)
    metadata_iv_base64: str = Field(min_length=16, max_length=64)
    payload_iv_base64: str = Field(min_length=16, max_length=64)
    salt_base64: str = Field(min_length=16, max_length=64)
    kdf_iterations: int = Field(ge=310_000, le=2_000_000)
    ciphertext_sha256: str = Field(pattern=SHA256_PATTERN)
    ciphertext_bytes: int = Field(gt=0)


class FinalizeEvidenceRequest(BaseModel):
    ciphertext_sha256: str = Field(pattern=SHA256_PATTERN)


class CaseResponse(BaseModel):
    id: UUID
    title: str
    status: str
    created_at: datetime


class EvidenceResponse(BaseModel):
    id: UUID
    case_id: UUID
    status: str
    encryption_version: str
    metadata_ciphertext_base64: str
    metadata_iv_base64: str
    payload_iv_base64: str
    salt_base64: str
    kdf_iterations: int
    ciphertext_sha256: str
    ciphertext_bytes: int
    created_at: datetime


class UploadTicketResponse(BaseModel):
    evidence_id: UUID
    upload_url: str
    upload_token: str | None = None
    expires_in_seconds: int
    expires_at_epoch_ms: int


class DownloadTicketResponse(BaseModel):
    download_url: str
    expires_in_seconds: int
    expires_at_epoch_ms: int


class LedgerEventResponse(BaseModel):
    id: UUID
    action: str
    before_hash: str | None
    after_hash: str | None
    previous_event_hash: str | None
    event_hash: str
    occurred_at: datetime
