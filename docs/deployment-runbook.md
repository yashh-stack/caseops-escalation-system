# CaseOps P0 Deployment and Production Verification

## Architecture Overview

CaseOps is deployed directly with **Supabase** (PostgreSQL RLS, Supabase Auth, Storage) and an optional FastAPI backend or Supabase Edge Functions. The browser receives **only** `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, and `VITE_API_BASE_URL`. Never expose `SUPABASE_JWT_SECRET`, database connection strings, or a Supabase service-role key to client browsers.

| Component      | Required variables                                                                                    |
| -------------- | ----------------------------------------------------------------------------------------------------- |
| Frontend       | `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_API_BASE_URL`                             |
| Backend / API  | `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_JWT_SECRET`, `CORS_ORIGINS`, `CSP_MODE=enforce` |
| GitHub Actions | `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` repository secrets                               |

## Database and storage rollout

Apply `supabase/migrations/001_caseops_p0.sql` and `supabase/migrations/20261116000000_caseops_core_schema.sql` in the Supabase SQL editor or CLI migration pipeline.
Confirm that `caseops-private` storage bucket is set to private (`public=false`). The migration creates Storage RLS policies and application-table RLS policies with strict multi-tenant isolation (`owner_id = auth.uid()`).

> The API or Edge Function issues private upload/download tickets only after a valid Supabase JWT is verified and case ownership lookup succeeds. There is deliberately no public unauthenticated proxy route.

## FastAPI / Service deployment

Install `backend/requirements.txt` and start the service with `uvicorn app.main:app --host 0.0.0.0 --port "$PORT"`, with working directory set to `backend`. The service uses `secure` ASGI middleware plus CaseOps CSP controls. Set `CORS_ORIGINS` to the exact frontend host URL.

## Supabase Auth Configuration

In the Supabase Dashboard -> **Authentication** -> **URL Configuration**:
1. **Site URL:** `http://localhost:3000` (or production host domain).
2. **Redirect URLs:**
   - `http://localhost:3000/**`
   - `http://localhost:5173/**`
   - `https://<YOUR-PROJECT-ID>.supabase.co/**`

## Production boundary verification

| Check                                                                  | Expected result                                                                                                                              |
| ---------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /v1/cases/active` without `Authorization`                         | `401`                                                                                                                                        |
| Same request with an expired Supabase token                            | `401`                                                                                                                                        |
| User B requests Owner A’s `/v1/evidence/{evidence_id}/download-ticket` | `404`, with no signed URL in the response                                                                                                    |
| User B requests Owner A’s case evidence/event routes                   | `404`                                                                                                                                        |
| Owner A requests an available evidence download ticket                 | `200`, private signed URL, `expires_in_seconds=60`, and a future `expires_at_epoch_ms`; the client rejects tickets at or past that timestamp |
| Guess a storage key or request an unauthenticated route                | `404` or Storage RLS denial; never ciphertext delivery                                                                                       |
| Attempt `UPDATE` or `DELETE` against `case_events`                     | rejected; ledger remains append-only                                                                                                         |
| Check API response headers after `CSP_MODE=enforce`                    | `Content-Security-Policy` includes `frame-ancestors 'none'`; `X-Frame-Options: DENY`                                                         |
