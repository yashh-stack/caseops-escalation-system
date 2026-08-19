# CaseOps Audit Workpaper — 17 August 2026

## Evidence captured

| Area | Verified evidence | Preliminary conclusion |
|---|---|---|
| Build and unit checks | `pnpm check`, `pnpm test`, and `pnpm build` completed. Ten unit tests passed. | Build is reproducible; coverage is narrow relative to high-risk flows. |
| Authentication | Unauthenticated `case.lanes` request returned `401` in preview and published deployment. | Protected procedures reject unauthenticated callers. |
| Storage proxy | An unauthenticated request to an arbitrary `/manus-storage/{key}` returned a `307` signed-URL redirect. The implementation has no session or case ownership check. | Application-level evidence authorization is bypassable for any known storage key; investigate as a high-risk confidentiality issue. |
| Production headers | Published deployment returned HSTS and `X-Content-Type-Options: nosniff`; it also disclosed `X-Powered-By: Express` and lacked observed CSP, frame, referrer, and permissions headers. | Baseline transport protection exists, but browser hardening is incomplete. |
| Upload boundary | Server accepts 50 MB JSON / URL-encoded requests although evidence procedure caps decoded input at 10 MB. | Excess capacity increases parsing and memory DoS exposure. |
| Visual review | Overview, encrypted vault, unlock, packet, receipt, SLA, and dossier routes were captured at 1280px. | Visual system is coherent and responsive on inspected screens; empty states are polished but generic and the claim view was captured only as a loading skeleton. |
| Build output | Main browser bundle: 927,949 bytes uncompressed / 245,240 bytes gzip. Vite reported a >500 kB chunk warning. | Code splitting is required before claiming strong performance on constrained links. |

## Review boundaries

No fabricated user case data was inserted. Therefore, authenticated upload, stored-object retrieval, approval/export, dossier popup, and cross-user access were assessed through code inspection, unit checks, and unauthenticated boundary probes rather than a complete production E2E test.

## Responsive UI review

| Route | Mobile result | Finding |
|---|---|---|
| Claim Checker | Controls stack and remain readable at 375px. | Good form hierarchy. The lane and classification controls are visually tight; labels prevent ambiguity. |
| Packet Builder | Primary creation flow is readable and reachable. | Empty state explains the prerequisite, but should offer a direct route to Claims/Evidence rather than a dead-end instruction. |
| SLA Control | Template provenance and reminder disclaimer remain visible. | Clear distinction between sourced timing and follow-up reminders; date basis should also be shown before submission. |
| Dossier | The legal-scope caveat remains visible before the action. | The print flow lacks a visible redaction/approval gate on this independent surface. |
| Performance Lab | Responsive layout is clean. | It accurately limits claims, but the metrics are technical and lack baseline/threshold context for non-technical users. |

## UX and accessibility scope

The reviewed controls use visible labels and apparent focus styles, with status conveyed in text as well as colour. This is not a screen-reader or live keyboard-navigation conformance test. The audit did not observe form-level error summaries, focus relocation on validation failure, a global skip link, or a documented accessibility target such as WCAG 2.2 AA.
