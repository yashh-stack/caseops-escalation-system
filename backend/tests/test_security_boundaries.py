from datetime import UTC, datetime, timedelta
import os
from uuid import UUID

import jwt
from fastapi.testclient import TestClient

os.environ.setdefault("SUPABASE_URL", "https://example.supabase.co")
os.environ.setdefault("SUPABASE_PUBLISHABLE_KEY", "p" * 20)
os.environ.setdefault("SUPABASE_JWT_SECRET", "s" * 32)

from app.config import Settings
from app.main import create_app
from app.security import Principal

OWNER = "11111111-1111-1111-1111-111111111111"
OTHER = "22222222-2222-2222-2222-222222222222"
CASE_ID = UUID("aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa")
EVIDENCE_ID = UUID("bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb")
SECRET = "s" * 32


class FakeRepository:
    def __init__(self, _settings: Settings, principal: Principal):
        self.principal = principal

    async def close(self):
        return None

    async def active_case(self):
        return self._case() if self.principal.user_id == OWNER else None

    async def create_case(self, title: str):
        return {**self._case(), "title": title}

    async def get_owned_case(self, case_id: UUID):
        return self._case() if case_id == CASE_ID and self.principal.user_id == OWNER else None

    async def list_evidence(self, _case_id: UUID):
        return [self._evidence()] if self.principal.user_id == OWNER else []

    async def get_owned_evidence(self, evidence_id: UUID):
        return self._evidence(include_storage=True) if evidence_id == EVIDENCE_ID and self.principal.user_id == OWNER else None

    async def create_evidence_staging(self, values):
        return {"id": values["id"]}

    async def create_storage_upload_ticket(self, _storage_path: str):
        return {"url": "/storage/v1/object/upload/sign/caseops-private/private-ticket", "token": "private-ticket"}

    async def create_storage_download_ticket(self, _storage_path: str):
        return {"signedURL": "/storage/v1/object/sign/caseops-private/private-ticket"}

    async def mark_available(self, _evidence_id: UUID, _ciphertext_sha256: str):
        return None

    async def append_event(self, _case_id, _action, _before_hash, _after_hash):
        return {"id": "cccccccc-cccc-cccc-cccc-cccccccccccc"}

    async def list_events(self, _case_id):
        return []

    @staticmethod
    def _case():
        return {"id": str(CASE_ID), "title": "Owner case", "status": "active", "created_at": "2026-08-20T00:00:00Z"}

    @staticmethod
    def _evidence(include_storage: bool = False):
        row = {"id": str(EVIDENCE_ID), "case_id": str(CASE_ID), "status": "available", "encryption_version": "caseops-pbkdf2-aes-gcm-2", "metadata_ciphertext_base64": "x" * 24, "metadata_iv_base64": "x" * 16, "payload_iv_base64": "x" * 16, "salt_base64": "x" * 16, "kdf_iterations": 600000, "ciphertext_sha256": "a" * 64, "ciphertext_bytes": 1, "created_at": "2026-08-20T00:00:00Z"}
        if include_storage:
            row["storage_path"] = f"{OWNER}/{CASE_ID}/{EVIDENCE_ID}.bin"
        return row


def make_client(csp_mode: str = "report-only") -> TestClient:
    settings = Settings(supabase_url="https://example.supabase.co", supabase_publishable_key="p" * 20, supabase_jwt_secret=SECRET, environment="test", csp_mode=csp_mode)
    return TestClient(create_app(settings, repository_factory=FakeRepository))


def bearer(subject: str, expires_in_seconds: int = 60) -> dict[str, str]:
    token = jwt.encode({"sub": subject, "aud": "authenticated", "exp": datetime.now(UTC) + timedelta(seconds=expires_in_seconds)}, SECRET, algorithm="HS256")
    return {"Authorization": f"Bearer {token}"}


def test_anonymous_request_fails_closed_and_has_report_only_csp():
    response = make_client().get("/v1/cases/active")
    assert response.status_code == 401, response.text
    assert "frame-ancestors 'none'" in response.headers["content-security-policy-report-only"]
    assert response.headers["x-frame-options"] == "DENY"


def test_csp_can_move_from_report_only_to_enforce_without_relaxing_anti_framing():
    response = make_client(csp_mode="enforce").get("/v1/cases/active")
    assert response.status_code == 401
    assert "content-security-policy" in response.headers
    assert "content-security-policy-report-only" not in response.headers
    assert "frame-ancestors 'none'" in response.headers["content-security-policy"]
    assert response.headers["x-frame-options"] == "DENY"


def test_expired_token_fails_closed():
    response = make_client().get("/v1/cases/active", headers=bearer(OWNER, expires_in_seconds=-1))
    assert response.status_code == 401


def test_wrong_user_cannot_resolve_evidence_id_or_download_ticket():
    response = make_client().post(f"/v1/evidence/{EVIDENCE_ID}/download-ticket", headers=bearer(OTHER))
    assert response.status_code == 404
    assert "private-ticket" not in response.text


def test_owner_can_request_only_expiring_private_download_ticket():
    response = make_client().post(f"/v1/evidence/{EVIDENCE_ID}/download-ticket", headers=bearer(OWNER))
    assert response.status_code == 200
    assert response.json()["expires_in_seconds"] == 60
    assert response.json()["expires_at_epoch_ms"] > int(datetime.now(UTC).timestamp() * 1000)
    assert "private-ticket" in response.json()["download_url"]
    assert "/evidence/" not in response.json()["download_url"]


def test_wrong_user_cannot_list_another_case_or_ledger():
    client = make_client()
    evidence_response = client.get(f"/v1/cases/{CASE_ID}/evidence", headers=bearer(OTHER))
    events_response = client.get(f"/v1/cases/{CASE_ID}/events", headers=bearer(OTHER))
    assert evidence_response.status_code == 404
    assert events_response.status_code == 404


def test_no_public_proxy_by_storage_key_route_exists():
    response = make_client().get("/manus-storage/known-or-guessed-key")
    assert response.status_code == 404
