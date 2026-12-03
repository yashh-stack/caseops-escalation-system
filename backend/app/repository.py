from __future__ import annotations

from typing import Any
from uuid import UUID

import httpx
from fastapi import HTTPException, status

from .config import Settings
from .security import Principal


class SupabaseRepository:
    """Per-request PostgREST/Storage gateway using the caller's token, never a service key."""

    def __init__(self, settings: Settings, principal: Principal, client: httpx.AsyncClient | None = None):
        self.settings = settings
        self.principal = principal
        self.client = client or httpx.AsyncClient(timeout=15.0)
        self._owns_client = client is None

    async def close(self) -> None:
        if self._owns_client:
            await self.client.aclose()

    @property
    def headers(self) -> dict[str, str]:
        return {"apikey": self.settings.supabase_publishable_key, "Authorization": f"Bearer {self.principal.access_token}", "Content-Type": "application/json"}

    def _rest_url(self, path: str) -> str:
        return f"{str(self.settings.supabase_url).rstrip('/')}/rest/v1/{path.lstrip('/')}"

    def _storage_url(self, path: str) -> str:
        return f"{str(self.settings.supabase_url).rstrip('/')}/storage/v1/{path.lstrip('/')}"

    async def _request(self, method: str, url: str, **kwargs: Any) -> httpx.Response:
        try:
            response = await self.client.request(method, url, headers=self.headers, **kwargs)
        except httpx.RequestError as exc:
            raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail="Protected data service unavailable") from exc
        if response.status_code in {401, 403}:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Request denied")
        if response.status_code >= 400:
            raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail="Protected data service unavailable")
        return response

    async def active_case(self) -> dict[str, Any] | None:
        response = await self._request("GET", self._rest_url("cases"), params={"select": "id,title,status,created_at", "order": "updated_at.desc", "limit": "1"})
        rows = response.json()
        return rows[0] if rows else None

    async def create_case(self, title: str) -> dict[str, Any]:
        response = await self._request("POST", self._rest_url("cases"), headers={**self.headers, "Prefer": "return=representation"}, json={"title": title, "owner_id": self.principal.user_id})
        return response.json()[0]

    async def get_owned_case(self, case_id: UUID) -> dict[str, Any] | None:
        response = await self._request("GET", self._rest_url("cases"), params={"select": "id,title,status,created_at", "id": f"eq.{case_id}", "limit": "1"})
        rows = response.json()
        return rows[0] if rows else None

    async def create_evidence_staging(self, values: dict[str, Any]) -> dict[str, Any]:
        response = await self._request("POST", self._rest_url("evidence"), headers={**self.headers, "Prefer": "return=representation"}, json=values)
        return response.json()[0]

    async def get_owned_evidence(self, evidence_id: UUID) -> dict[str, Any] | None:
        """Every evidence-id path includes an owner-constrained case join and also relies on RLS."""
        response = await self._request("GET", self._rest_url("evidence"), params={"select": "id,case_id,status,encryption_version,metadata_ciphertext_base64,metadata_iv_base64,payload_iv_base64,salt_base64,kdf_iterations,ciphertext_sha256,ciphertext_bytes,storage_path,created_at,cases!inner(owner_id)", "id": f"eq.{evidence_id}", "cases.owner_id": f"eq.{self.principal.user_id}", "limit": "1"})
        rows = response.json()
        if not rows or rows[0].get("cases", {}).get("owner_id") != self.principal.user_id:
            return None
        return rows[0]

    async def list_evidence(self, case_id: UUID) -> list[dict[str, Any]]:
        if not await self.get_owned_case(case_id):
            return []
        response = await self._request("GET", self._rest_url("evidence"), params={"select": "id,case_id,status,encryption_version,metadata_ciphertext_base64,metadata_iv_base64,payload_iv_base64,salt_base64,kdf_iterations,ciphertext_sha256,ciphertext_bytes,created_at", "case_id": f"eq.{case_id}", "order": "created_at.desc"})
        return response.json()

    async def mark_available(self, evidence_id: UUID, ciphertext_sha256: str) -> None:
        await self._request("POST", self._rest_url("rpc/finalize_evidence"), json={"p_evidence_id": str(evidence_id), "p_ciphertext_sha256": ciphertext_sha256})

    async def create_storage_upload_ticket(self, storage_path: str) -> dict[str, Any]:
        response = await self._request("POST", self._storage_url(f"object/upload/sign/{self.settings.caseops_bucket}/{storage_path}"), json={})
        return response.json()

    async def create_storage_download_ticket(self, storage_path: str) -> dict[str, Any]:
        response = await self._request("POST", self._storage_url(f"object/sign/{self.settings.caseops_bucket}/{storage_path}"), json={"expiresIn": self.settings.signed_url_ttl_seconds})
        return response.json()

    async def append_event(self, case_id: UUID, action: str, before_hash: str | None, after_hash: str | None) -> dict[str, Any]:
        response = await self._request("POST", self._rest_url("rpc/append_case_event"), json={"p_case_id": str(case_id), "p_action": action, "p_before_hash": before_hash, "p_after_hash": after_hash})
        return response.json()

    async def list_events(self, case_id: UUID) -> list[dict[str, Any]]:
        if not await self.get_owned_case(case_id):
            return []
        response = await self._request("GET", self._rest_url("case_events"), params={"select": "id,action,before_hash,after_hash,previous_event_hash,event_hash,occurred_at", "case_id": f"eq.{case_id}", "order": "occurred_at.asc"})
        return response.json()
