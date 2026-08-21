# CaseOps Current-Build Expert Review and Gated Roadmap

**Review date:** 21 August 2026  
**Scope:** Current React/Vite client, FastAPI P0 API, Supabase migration/RLS/storage controls, client encryption, CI, deployment configuration, and the unauthenticated experience.

## Executive Assessment

The current build is a **credible P0 security foundation**, not yet a production-ready victim-escalation system. It correctly moves away from the retired Node/tRPC application path, uses Supabase Auth with caller-scoped backend requests, encrypts evidence payloads and metadata in the browser, keeps the storage bucket private, and presents a compact FastAPI route surface. Local regression tests, vulnerability scans, production builds, and SBOM generation all pass.

However, this P0 cannot be accepted as production-ready until the **real Supabase migration/RLS test**, **real magic-link callback**, **FastAPI hosting**, and **production boundary checks** are completed. In addition, the ledger currently risks duplicate and concurrent-chain events, and the current storage provider flow is **time-limited but not provably single-use**. Those findings must be resolved before building claims, exports, or escalation workflows.

> **Decision:** Do not begin feature expansion until the P0 remediation gate below is accepted and passed against the real Supabase project.

## Verified Current State

| Area | Evidence | Assessment |
|---|---|---|
| Frontend | React/TypeScript/Vite P0 workspace; Vite production output is now `dist/public`. | **Pass locally** |
| Authentication | Supabase browser client persists/detects sessions; FastAPI verifies bearer JWTs and does not trust a client-supplied owner ID. | **Pass in code; not verified end to end** |
| Evidence encryption | Browser-side AES-256-GCM encrypts payload and metadata; PBKDF2-SHA-256 uses 600,000 iterations; decryption checks ciphertext and plaintext hashes. | **Pass locally** |
| Private storage | `caseops-private` bucket is configured non-public; API generates protected upload/download tickets only after an evidence-ID ownership check. | **Pass in code; real storage policy not exercised** |
| RLS and relational integrity | Foreign keys, claim/evidence composite uniqueness, owner policies, and append-only trigger are expressed in the migration. | **Designed; migration test not executed against a target Supabase database** |
| Ledger | `case_events` stores actor/action/before/after/previous/event hashes and rejects update/delete. | **Partially pass; integrity remediation required** |
| API boundary suite | Seven FastAPI tests cover anonymous, expired-token, wrong-user, private-ticket, CSP mode, and absent public-proxy route behavior. | **Pass, using a fake repository** |
| Client suite | Five Vitest tests cover envelope round-trip/tamper failures, ticket expiry rejection, and Auth settings reachability. | **Pass** |
| Dependency posture | `pnpm audit --audit-level=high` and `pip-audit -r backend/requirements.txt` return no known vulnerabilities. | **Pass at review time** |
| CI/SBOM | GitHub Actions runs type/tests/audits/builds and uploads frontend/backend CycloneDX SBOM artifacts. | **Present; not yet observed on a connected repository run** |
| Bundle | Current Vite output totals approximately 183 KB gzip across entry/runtime/vendor assets. | **Passes the stated 300 KB first-load budget** |
| UX | Unauthenticated screen is usable, keyboard-addressable, and visually calm. | **Needs product-specific design and authenticated-flow review** |

## Test Record

| Verification | Result | Coverage boundary |
|---|---|---|
| `pnpm check` | Pass | TypeScript compilation |
| `pnpm test` | Pass: 5 tests | Crypto envelope, stale ticket guard, Supabase Auth settings reachability |
| `PYTHONPATH=backend pytest -q backend/tests` | Pass: 7 tests | Fake-repository API auth, ownership, CSP, and no-public-proxy behavior |
| `pnpm audit --audit-level=high` | Pass | Current JavaScript dependency graph |
| `pip-audit -r backend/requirements.txt` | Pass | Current Python runtime requirements |
| `pnpm build` | Pass | Static production build to `dist/public` |
| `pnpm sbom:frontend` / `pnpm sbom:backend` | Pass | CycloneDX artifacts generated |

## Findings and Required Remediation

| Priority | Finding | Evidence and consequence | Required disposition |
|---|---|---|---|
| **P0** | Real Supabase RLS/storage tests have not run. | `supabase/tests/caseops_rls.test.sql` exists but no target database migration has been applied or test run recorded. Fake repository tests cannot prove Postgres policies. | Apply migration in a disposable Supabase test project, run SQL RLS tests as anon/owner/wrong-user, and retain CI output. |
| **P0** | Magic-link flow is not verified end to end. | Observed sign-in request hit Supabase email rate limiting; redirect allow-list configuration requires dashboard action. | Configure Site URL + exact redirect URL, then verify a real browser session and authenticated API call. |
| **P0** | Ledger duplication and concurrency risk. | Both SQL triggers and FastAPI routes append `case.created`/`evidence.upload_staged` events. The staged-evidence trigger reads its previous hash without the case-row lock used by `append_case_event`. | Choose one authoritative append path per action; serialize every chain append on the case row; add concurrent-insert and exactly-one-event tests. |
| **P0** | “Single-use signed URL” is not currently proven. | Supabase storage signed URLs are issued with a 60-second TTL and client expiry guard, but the current provider URL is not marked consumed after first retrieval. | Decide an architecture: accept short-lived replayable URLs and document it, or add a one-time server/edge exchange. Do not claim single-use until tested. |
| **P0** | Publication and FastAPI deployment are not complete. | Local build now writes `dist/public`, but prior managed deployment logs used older `dist/client` output. The backend has no observed Railway/FastAPI production deployment. | Checkpoint current output fix, deploy FastAPI, set exact CORS origin, then run the production verification matrix. |
| **P1** | Direct RLS insertion can create evidence metadata with a storage path that is not explicitly asserted to start with the caller ID. | API derives a safe path, but the evidence insert policy only checks case ownership. | Add `split_part(storage_path, '/', 1) = auth.uid()::text` to the evidence insert policy and test direct PostgREST attempts. |
| **P1** | Core case-management functions are absent. | No claims, receipts, packets, filings, SLA, router, or unified export endpoints/UI are active. | Implement only after the P0 remediation gate passes. |
| **P1** | Upload policy controls are incomplete. | File cap exists, but no per-user quota/rate limit, user-visible preflight, or client-side file signature check is implemented. Since the server only receives ciphertext, server-side plaintext magic-byte validation conflicts with the encryption model. | Define a client-side signature-validation policy before encryption, plus server-side quota/rate limiting for ticket issuance. |
| **P2** | UX is generic and implementation-revealing. | The sign-in copy names Supabase and the page lacks a case-operations visual system. Authenticated/mobile flows have not been visually tested. | Add branded, trauma-informed copy, accessible status states, mobile guided flow, and authenticated screenshots after P1. |

## Approved Sequencing Proposal

### Phase 0.1 — Foundation Remediation and Production Proof

This is the next implementation phase. It addresses only blockers identified above: authoritative ledger writes, storage-path binding, real Supabase migration/RLS tests, magic-link browser verification, FastAPI deployment configuration, and production boundary tests. It does **not** add product workflows.

| Gate | Required proof before Phase 1 |
|---|---|
| Ledger | Exactly one event per protected action; hash chain remains linear under concurrent evidence staging; update/delete remains rejected. |
| RLS | Actual Supabase test run proves anonymous denial, wrong-user denial, owner access, claim/evidence integrity, and storage denial. |
| Evidence access | Unknown/wrong-user evidence IDs leak no data; expired ticket fails; no public storage key route exists; final access semantics are truthfully documented. |
| Auth | Magic link returns to an allow-listed origin, establishes a session, and permits owner-only API calls. |
| Production | Railway FastAPI health/API check and Vercel frontend smoke test pass; CSP moves to enforce only after report review. |
| Quality | Full local/CI tests, high-severity audit gates, SBOMs, and deployment runbook are green. |

### Phase 1 — Evidence-Linked Claims and Unified Export Safety Gate

Add encrypted claims, claim/evidence links, receipts, packets, versioned approvals, redaction detection, explicit override, and one shared dossier/packet export path. The phase must maintain no plaintext PII in application tables.

**Acceptance:** every claim has its classification; serious claims cannot proceed without the configured evidence threshold; dossier and packet exports share one audit-logged gate; wrong-user/anonymous export attempts fail closed.

### Phase 2 — Channel Router, Filing Ledger, and SLA Engine

Implement the decision-table router, official channel definitions, filing records, SLA countdowns, escalation conditions, and draft generation for NCRP/CERT-In/1930/EPFiGMS/CPGRAMS/RTI/DLSA routes. Keep drafts as review-required artefacts; do not auto-submit external complaints.

**Acceptance:** route decisions have deterministic tests; deadlines use captured timestamps; breach transitions generate a reviewable next-step draft; all filing actions are ledgered and access controlled.

### Phase 3 — Intake Hardening, Entity Cross-Check, and Bilingual Drafting

Add pre-encryption client-side file-signature validation, ticket issuance quotas/rate limits, encrypted entity extraction/cross-check workflow, bilingual Hindi/English drafting, and a refined CSP enforcement rollout. No external lookup or publishing occurs without user approval.

**Acceptance:** malformed/oversized inputs fail before upload; quota abuse is denied; extraction results are explicitly marked as unverified until evidence-backed; Hindi/English outputs pass human-review fields and redaction gate.

### Phase 4 — Accessibility, Mobile Guided Flow, and Release Operations

Route-split authenticated product surfaces, complete WCAG 2.2 AA review, add mobile filing guidance, observability, backup/export practice, incident response playbook, and operational release gates.

**Acceptance:** first-load budget remains below 300 KB gzip; keyboard/screen-reader/mobile tests pass; production health, auth, RLS, download, and rollback checks are documented and rehearsed.

## Review Cadence for Every Phase

Each phase follows the same fixed sequence:

1. **Design review:** confirm data model, threat model, scope boundary, and test matrix before coding.
2. **Build:** implement the smallest coherent slice with migrations and API/UI changes together.
3. **Test:** run unit, integration, real Supabase RLS/storage (when relevant), wrong-user, anonymous, expired-link, and browser-flow tests.
4. **Audit:** run dependency scans, SBOM creation, static architecture checks, and manual UX/accessibility review.
5. **Fix:** resolve every P0/P1 finding before progression; defer only documented P2 work.
6. **Release review:** checkpoint, deploy only with user approval, execute production smoke/boundary tests, and record residual risk.

## User Decision Needed

Approve **Phase 0.1 — Foundation Remediation and Production Proof** as the next build phase. The highest-impact architectural decision is whether evidence downloads must be technically **single-use** or whether a short-lived, replayable provider signed URL is acceptable; the current Supabase native signed-URL path supports the latter without an additional one-time exchange layer.
