from __future__ import annotations

from collections.abc import Callable
from contextlib import asynccontextmanager
from datetime import UTC, datetime, timedelta
from hashlib import sha256
from uuid import UUID, uuid4

from fastapi import Depends, FastAPI, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from secure import Preset, Secure
from secure.middleware import SecureASGIMiddleware

from .config import Settings, get_settings
from .repository import SupabaseRepository
from .schemas import CaseResponse, CreateCaseRequest, CreateEvidenceTicketRequest, DownloadTicketResponse, EvidenceResponse, FinalizeEvidenceRequest, LedgerEventResponse, UploadTicketResponse
from .security import JWTVerifier, Principal, current_principal


def _hash_text(value: str) -> str:
    return sha256(value.encode("utf-8")).hexdigest()


class SecurityHeadersMiddleware:
    """FastAPI helmet-equivalent header baseline with an explicit report-only-to-enforce CSP switch."""

    def __init__(self, app: FastAPI, settings: Settings):
        self.app = app
        self.settings = settings

    async def __call__(self, scope, receive, send):  # type: ignore[no-untyped-def]
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        async def send_with_security_headers(message):  # type: ignore[no-untyped-def]
            if message["type"] == "http.response.start":
                headers = {key.lower(): value for key, value in message.get("headers", [])}
                csp = "default-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'; img-src 'self' data:; style-src 'self'; script-src 'self'; connect-src 'self'"
                if self.settings.csp_report_uri:
                    csp = f"{csp}; report-uri {self.settings.csp_report_uri}"
                header_name = b"content-security-policy-report-only" if self.settings.csp_mode == "report-only" else b"content-security-policy"
                headers.pop(b"content-security-policy", None)
                headers.pop(b"content-security-policy-report-only", None)
                headers[header_name] = csp.encode()
                headers[b"x-frame-options"] = b"DENY"
                headers[b"x-content-type-options"] = b"nosniff"
                headers[b"referrer-policy"] = b"no-referrer"
                headers[b"permissions-policy"] = b"camera=(), microphone=(), geolocation=(), payment=(), usb=()"
                headers[b"cross-origin-opener-policy"] = b"same-origin"
                headers[b"cross-origin-resource-policy"] = b"same-site"
                if self.settings.environment == "production":
                    headers[b"strict-transport-security"] = b"max-age=63072000; includeSubDomains; preload"
                message["headers"] = list(headers.items())
            await send(message)

        await self.app(scope, receive, send_with_security_headers)


def create_app(settings: Settings | None = None, repository_factory: Callable[[Settings, Principal], SupabaseRepository] = SupabaseRepository, verifier: JWTVerifier | None = None) -> FastAPI:
    app_settings = settings or get_settings()

    @asynccontextmanager
    async def lifespan(_: FastAPI):
        yield

    app = FastAPI(title="CaseOps API", version="0.1.0", docs_url=None, redoc_url=None, lifespan=lifespan)
    app.state.settings = app_settings
    app.state.repository_factory = repository_factory
    app.state.jwt_verifier = verifier or JWTVerifier(app_settings)
    app.add_middleware(SecureASGIMiddleware, secure=Secure.from_preset(Preset.STRICT))
    app.add_middleware(SecurityHeadersMiddleware, settings=app_settings)
    app.add_middleware(CORSMiddleware, allow_origins=app_settings.cors_origins, allow_credentials=False, allow_methods=["GET", "POST", "PATCH"], allow_headers=["Authorization", "Content-Type"], max_age=600)

    async def repository_for(principal: Principal = Depends(current_principal)):
        repository = app.state.repository_factory(app.state.settings, principal)
        try:
            yield repository
        finally:
            await repository.close()

    @app.get("/healthz", include_in_schema=False)
    async def healthz():
        return {"status": "ok"}

    @app.get("/v1/cases/active", response_model=CaseResponse | None)
    async def active_case(repository: SupabaseRepository = Depends(repository_for)):
        return await repository.active_case()

    @app.post("/v1/cases", response_model=CaseResponse, status_code=status.HTTP_201_CREATED)
    async def create_case(payload: CreateCaseRequest, repository: SupabaseRepository = Depends(repository_for)):
        case = await repository.create_case(payload.title)
        await repository.append_event(UUID(case["id"]), "case.created", None, _hash_text(payload.title))
        return case

    @app.get("/v1/cases/{case_id}/evidence", response_model=list[EvidenceResponse])
    async def list_evidence(case_id: UUID, repository: SupabaseRepository = Depends(repository_for)):
        if not await repository.get_owned_case(case_id):
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Case not found")
        return await repository.list_evidence(case_id)

    @app.post("/v1/evidence/upload-ticket", response_model=UploadTicketResponse, status_code=status.HTTP_201_CREATED)
    async def create_upload_ticket(payload: CreateEvidenceTicketRequest, principal: Principal = Depends(current_principal), repository: SupabaseRepository = Depends(repository_for)):
        if payload.ciphertext_bytes > app_settings.max_ciphertext_bytes:
            raise HTTPException(status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE, detail="Ciphertext exceeds the upload limit")
        if not await repository.get_owned_case(payload.case_id):
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Case not found")
        evidence_id = uuid4()
        storage_path = f"{principal.user_id}/{payload.case_id}/{evidence_id}.bin"
        evidence = await repository.create_evidence_staging({"id": str(evidence_id), "case_id": str(payload.case_id), "status": "staging", "encryption_version": payload.encryption_version, "metadata_ciphertext_base64": payload.metadata_ciphertext_base64, "metadata_iv_base64": payload.metadata_iv_base64, "payload_iv_base64": payload.payload_iv_base64, "salt_base64": payload.salt_base64, "kdf_iterations": payload.kdf_iterations, "ciphertext_sha256": payload.ciphertext_sha256, "ciphertext_bytes": payload.ciphertext_bytes, "storage_path": storage_path})
        ticket = await repository.create_storage_upload_ticket(storage_path)
        await repository.append_event(payload.case_id, "evidence.upload_staged", None, payload.ciphertext_sha256)
        raw_url = ticket.get("url")
        if not isinstance(raw_url, str):
            raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail="Private upload ticket unavailable")
        upload_url = raw_url if raw_url.startswith("http") else f"{str(app_settings.supabase_url).rstrip('/')}{raw_url}"
        expires_at = datetime.now(UTC) + timedelta(seconds=app_settings.signed_url_ttl_seconds)
        return UploadTicketResponse(evidence_id=UUID(evidence["id"]), upload_url=upload_url, upload_token=ticket.get("token"), expires_in_seconds=app_settings.signed_url_ttl_seconds, expires_at_epoch_ms=int(expires_at.timestamp() * 1000))

    @app.post("/v1/evidence/{evidence_id}/finalize", status_code=status.HTTP_204_NO_CONTENT)
    async def finalize_evidence(evidence_id: UUID, payload: FinalizeEvidenceRequest, repository: SupabaseRepository = Depends(repository_for)):
        evidence = await repository.get_owned_evidence(evidence_id)
        if not evidence or evidence["status"] != "staging":
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Evidence not found")
        if evidence["ciphertext_sha256"] != payload.ciphertext_sha256:
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Ciphertext integrity mismatch")
        await repository.mark_available(evidence_id, payload.ciphertext_sha256)

    @app.post("/v1/evidence/{evidence_id}/download-ticket", response_model=DownloadTicketResponse)
    async def create_download_ticket(evidence_id: UUID, repository: SupabaseRepository = Depends(repository_for)):
        evidence = await repository.get_owned_evidence(evidence_id)
        if not evidence or evidence["status"] != "available":
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Evidence not found")
        ticket = await repository.create_storage_download_ticket(evidence["storage_path"])
        raw_url = ticket.get("signedURL") or ticket.get("signedUrl")
        if not isinstance(raw_url, str):
            raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail="Private download ticket unavailable")
        download_url = raw_url if raw_url.startswith("http") else f"{str(app_settings.supabase_url).rstrip('/')}{raw_url}"
        await repository.append_event(UUID(evidence["case_id"]), "evidence.download_ticket_issued", None, _hash_text(str(evidence_id)))
        expires_at = datetime.now(UTC) + timedelta(seconds=app_settings.signed_url_ttl_seconds)
        return DownloadTicketResponse(download_url=download_url, expires_in_seconds=app_settings.signed_url_ttl_seconds, expires_at_epoch_ms=int(expires_at.timestamp() * 1000))

    @app.get("/v1/cases/{case_id}/events", response_model=list[LedgerEventResponse])
    async def list_events(case_id: UUID, repository: SupabaseRepository = Depends(repository_for)):
        if not await repository.get_owned_case(case_id):
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Case not found")
        return await repository.list_events(case_id)

    return app


app = create_app()
