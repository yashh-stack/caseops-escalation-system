# CaseOps — Victim Escalation & Evidence Management System

[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-blue.svg?logo=typescript)](https://www.typescriptlang.org/)
[![License](https://img.shields.io/badge/License-Apache_2.0-green.svg)](LICENSE)
[![Tests](https://img.shields.io/badge/Tests-22%2F22%20Passing-brightgreen.svg)]()
[![Compliance](https://img.shields.io/badge/Compliance-DPDP_Act_2023%20%7C%20RBI_Ombudsman-orange.svg)]()
[![Architecture](https://img.shields.io/badge/Security-Multi--Tenant%20RLS%20%7C%20SHA--256%20Chain-purple.svg)]()

> **Live Deployment:** [https://caseops-escalation-system.vercel.app](https://caseops-escalation-system.vercel.app) *(or [https://caseops-victim-escalation.vercel.app](https://caseops-victim-escalation.vercel.app))*  
> **Target Regulatory Framework:** Reserve Bank of India (RBI) Integrated Ombudsman Scheme (2021), MHA Indian Cybercrime Coordination Centre (I4C / 1930 NCRP), MeitY DPDP Act 2023 & Rules 2025.

---

## 📌 GitHub Repository Metadata

*Copy and paste these exact values into your GitHub repository settings:*

- **Description:**  
  `Evidence-grounded case management & statutory escalation platform for digital financial fraud victims and cyber advocates in India. Features DPDP PII redactors, SHA-256 evidence vaults, 30-day RBI Ombudsman SLA trackers, and session-proof grievance dossier generators.`
- **Website / Live URL:**  
  `https://caseops-escalation-system.vercel.app`
- **Topics / Tags:**  
  `caseops`, `cyber-fraud`, `evidence-management`, `dpdp-act-2023`, `rbi-ombudsman`, `ncrp-1930`, `fintech-dispute`, `tamper-evident`, `postgresql-rls`, `typescript`

---

## 🎯 What is CaseOps?

In India, over **1.1 million financial cyber-fraud complaints** are filed annually. Victims and their legal helpers face a broken, adversarial reporting ecosystem:
1. **Opaque Portals & Session Timeouts:** Victims spend hours compiling transaction logs, only for government and banking grievance portals to time out after 15 minutes, discarding unsubmitted evidence.
2. **Unlawful Coercive Recovery:** Banks and third-party recovery agencies continue aggressive recovery calls, interest compounding, and adverse CIBIL reporting even while cases are actively pending before the RBI Integrated Ombudsman (violating Chapter VI of RBI Master Direction on Credit Card Conduct).
3. **Evidence Fragmentation & PII Leaks:** Cleartext Aadhaar, PAN, and card numbers are sent insecurely over WhatsApp or plain email without cryptographic timestamps or tamper-evident integrity proof.

**CaseOps** solves this by acting as a zero-fluff, privacy-first **evidence vault and statutory escalation engine**. It structures victim narratives, hashes attachments with SHA-256, tracks 30-day statutory bank SLAs, and compiles submission-ready, clipboard-safe legal dossiers before portal entry.

---

## 🏗️ System Architecture

```mermaid
flowchart TD
    subgraph Intake ["1. Intake & Minimization Tier"]
        A["Victim / Advocate Statement"] --> B["PiiMasker Engine"]
        B -->|"Masks Aadhaar, PAN, Card, Mobile, UPI"| C["Sanitized Case Record"]
    end

    subgraph EvidenceVault ["2. Cryptographic Evidence Vault"]
        D["Uploaded Files (PDF, PNG, JPG)"] --> E["UploadValidator"]
        E -->|"Magic Byte Inspection & 5MB Cap"| F["computeSha256() & computeChainHash()"]
        F -->|"Tamper-Evident Chronological Proof"| G["Encrypted Storage Bucket"]
    end

    subgraph Governance ["3. Multi-Tenant Authorization & DB"]
        C --> H[("PostgreSQL 15+ Schema")]
        G --> H
        H -->|"Enforced via Row Level Security (RLS)"| I["Tenant Isolation: Victim vs. Advocate vs. Org"]
        H -->|"REVOKE UPDATE, DELETE"| J["Append-Only Audit Trail"]
    end

    subgraph Escalation ["4. Statutory Escalation Engine"]
        H --> K["EscalationEngine"]
        K -->|"30-Day SLA Countdown"| L{"Bank PNO Resolution?"}
        L -->|"Unresolved / Rejected"| M["Eligible: RBI Integrated Ombudsman (CMS)"]
        L -->|"Active Adjudication"| N["Statutory Notice: Coercive Recovery Barred"]
        M --> O["DossierBuilder"]
        O -->|"Source-Linked Markdown & JSON Export"| P["Session-Proof Grievance Package"]
    end
```

---

## ⚡ Core Engine Modules

| Module | Location | Purpose |
|---|---|---|
| **Evidence Hasher** | [`src/lib/evidence-hasher.ts`](src/lib/evidence-hasher.ts) | Computes deterministic SHA-256 signatures and chronological hash-chains across events to detect retroactive evidence tampering. |
| **PII Redactor** | [`src/lib/pii-masker.ts`](src/lib/pii-masker.ts) | Strips sensitive Indian identifiers (Aadhaar last 4, PAN, 16-digit cards, mobile, UPI) per DPDP Act 2023 and UIDAI mandates. |
| **Upload Security** | [`src/lib/upload-validator.ts`](src/lib/upload-validator.ts) | Inspects binary magic bytes (`%PDF`, PNG, JPEG), strictly blocks double-extensions (`.pdf.exe`), and enforces the 5MB statutory portal limit. |
| **Escalation Engine** | [`src/lib/escalation-engine.ts`](src/lib/escalation-engine.ts) | Evaluates RBI Ombudsman Scheme (2021) 30-day resolution windows and certifies legal immunity from recovery harassment under RBI Circular DBR.No.Leg.BC.78/09.07.005/2017-18. |
| **Dossier Builder** | [`src/lib/dossier-builder.ts`](src/lib/dossier-builder.ts) | Compiles clipboard-safe Markdown dossiers with SHA-256 evidence tables, ready for one-click paste into NCRP, Bank PNO, or RBI CMS portals. |
| **Immutable Audit** | [`src/lib/audit-logger.ts`](src/lib/audit-logger.ts) | Append-only audit logger storing cryptographic hashes of action payloads without leaking sensitive cleartext. |
| **Postgres RLS Schema** | [`supabase/migrations/`](supabase/migrations/) | Multi-tenant schema isolating cases by user and advocate organization, with database-level immutability triggers. |

---

## 🧪 Empirical Verification Loop

CaseOps includes a rigorous automated test suite testing cryptographic integrity, edge cases, and attack vectors:

```bash
npm test
```

### Verified Test Telemetry:
```
▶ CaseOps Core Verification Suite
  ✔ 1. Cryptographic Evidence Hashing & Tamper Detection (6.70ms)
    - Computes deterministic SHA-256 hash (64 hex characters)
    - Detects tampering when single byte of evidence payload is altered
    - Computes chronological chain hash across timeline events
  ✔ 2. Indian PII Masking & Data Minimization (DPDP Act) (7.14ms)
    - Masks 12-digit Indian Aadhaar number preserving last 4 digits
    - Masks Indian PAN preserving first 2 and last character
    - Masks 16-digit credit/debit card numbers preserving last 4 digits
    - Masks Indian mobile numbers (+91 ******2488)
    - Masks UPI handles (m***@okaxis)
    - Sanitizes mixed narrative containing multiple PII fields
  ✔ 3. File Upload Safety & Magic Bytes Validation (4.31ms)
    - Accepts genuine PDF buffer with %PDF magic bytes
    - Rejects double extension attacks (.pdf.exe)
    - Rejects path traversal in filenames (../../etc/passwd)
    - Rejects MIME type spoofing (claiming PDF for arbitrary text)
    - Rejects files exceeding 5MB portal statutory limit
  ✔ 4. RBI Integrated Ombudsman Escalation State Engine (3.74ms)
    - Enforces 30-day statutory waiting period from Bank PNO filing
    - Permits immediate Ombudsman escalation upon formal bank rejection letter
    - Issues statutory coercive recovery prohibition notice when Ombudsman is active
  ✔ 5. Escalation Dossier Generator & Source-Linked Markdown (41.59ms)
    - Generates fully cited Ombudsman dossier with SHA-256 evidence table
  ✔ 6. Immutable Audit Trail & Sanitized Hashing (0.81ms)
    - Records sanitized audit entry with SHA-256 payload hash without storing raw secrets
  ✔ 7. Multi-Tenant Authorization Denial Simulation (1.31ms)
    - Denies access to unauthorized third-party user
    - Allows access to legitimate assigned advocate in same organization
    - Denies access to advocate belonging to a different organization
✔ CaseOps Core Verification Suite (67.91ms)

ℹ tests 22 | pass 22 | fail 0 | duration_ms 337.196
```

---

## 🚀 Quickstart

### Prerequisites
- Node.js v20+ or v24+
- npm v10+

### Installation & Build
```bash
# Clone the repository
git clone https://github.com/yashh-stack/caseops.git
cd caseops

# Install dependencies
npm install

# Compile TypeScript
npm run build

# Run full test suite
npm test
```

---

## ⚖️ Legal & Statutory Footnotes

- **Zero Customer Liability:** Embedded references to RBI Circular `DBR.No.Leg.BC.78/09.07.005/2017-18` (Limiting Liability of Customers in Unauthorized Electronic Banking Transactions).
- **Prohibition on Coercive Recovery:** Formatted under Chapter VI of the RBI Master Direction on Credit Card Conduct and Clause 10(1) of the RBI Integrated Ombudsman Scheme, 2021.
- **Data Minimization:** Built in strict alignment with Section 6 (Informed Consent) and Section 12 (Right to Erasure) of the Digital Personal Data Protection Act, 2023.
- **Official Disclaimer:** CaseOps is an evidence-management and case-coordination tool. It does not provide legal representation, determine judicial guilt, guarantee fund recovery, or replace statutory law-enforcement channels.

---

## 📄 License

Licensed under the [Apache License, Version 2.0](LICENSE).
