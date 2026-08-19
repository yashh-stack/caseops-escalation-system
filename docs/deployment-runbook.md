# CaseOps P0 Deployment and Production Verification

## Required configuration

The frontend is a Vercel static build and the API is a separately hosted FastAPI service. Deploy the frontend only after the FastAPI URL and Supabase database migration are ready. The browser receives **only** `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, and `VITE_API_BASE_URL`. Never expose `SUPABASE_JWT_SECRET`, a database password, or a Supabase service-role key.

| Environment    | Required variables                                                                                    |
| -------------- | ----------------------------------------------------------------------------------------------------- |
| Vercel         | `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`, `VITE_API_BASE_URL`                             |
| FastAPI host   | `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_JWT_SECRET`, `CORS_ORIGINS`, `CSP_MODE=enforce` |
| GitHub Actions | `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` repository secrets                               |

## Database and storage rollout

Apply `supabase/migrations/001_caseops_p0.sql` in the Supabase SQL editor or with a reviewed Supabase migration workflow. Confirm that `caseops-private` is not public. The migration creates its Storage RLS policies and all application-table RLS policies; do not add a broad `storage.objects` policy.

> The FastAPI API signs a private upload/download ticket only after a Supabase JWT is verified and an `evidence_id` ownership lookup succeeds. There is deliberately no key-derived public proxy route.

## FastAPI deployment

Install `backend/requirements.txt` and start the service with `uvicorn app.main:app --host 0.0.0.0 --port "$PORT"`, with the working directory set to `backend`. The service uses the maintained `secure` ASGI middleware plus CaseOps CSP controls. Use a managed HTTPS host and set `CORS_ORIGINS` to the exact Vercel production origin. Start with `CSP_MODE=report-only`, examine CSP reports, and then set `CSP_MODE=enforce`; the policy always includes `frame-ancestors 'none'`.

## Vercel deployment

Import the repository, retain `vercel.json`, add the three Vercel variables above, and deploy. Set Supabase Auth redirect URLs to both the Vercel preview domain(s) used for testing and the final production domain. The user must trigger the final publication from the hosting account.

## Production boundary verification

Use two test accounts: **Owner A** and **User B**. Save HTTP status and timestamp evidence for every check.

| Check                                                                  | Expected result                                                                                                                              |
| ---------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /v1/cases/active` without `Authorization`                         | `401`                                                                                                                                        |
| Same request with an expired Supabase token                            | `401`                                                                                                                                        |
| User B requests Owner A’s `/v1/evidence/{evidence_id}/download-ticket` | `404`, with no signed URL in the response                                                                                                    |
| User B requests Owner A’s case evidence/event routes                   | `404`                                                                                                                                        |
| Owner A requests an available evidence download ticket                 | `200`, private signed URL, `expires_in_seconds=60`, and a future `expires_at_epoch_ms`; the client rejects tickets at or past that timestamp |
| Guess a storage key or request a removed proxy-style route             | `404` or Storage RLS denial; never ciphertext delivery                                                                                       |
| Attempt `UPDATE` or `DELETE` against `case_events`                     | rejected; ledger remains append-only                                                                                                         |
| Check API response headers after `CSP_MODE=enforce`                    | `Content-Security-Policy` includes `frame-ancestors 'none'`; `X-Frame-Options: DENY`                                                         |

Do not promote the deployment until all checks pass and the GitHub Actions workflow uploads both CycloneDX SBOM artifacts.
