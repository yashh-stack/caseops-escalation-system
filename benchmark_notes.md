# CaseOps Benchmark and Security Boundaries

## Evidence-led feature comparison

TheHive documentation demonstrates mature case-management patterns including cases, observables, tasks, attachments, access control, report templates, notifications, dashboards, and case-management KPIs. CaseOps adopts the appropriate single-victim equivalents: explicit evidence classification, claim-to-exhibit mapping, controlled workflows, receipt timelines, access boundaries, and measured local performance indicators. It does not claim SOC integrations, multi-organisation collaboration, alert ingestion, or threat-intelligence enrichment parity.

OpenCTI documents case context, entities and relationships, assigned tasks, status workflows, notes, template task lists, and reporting/timeline exports. CaseOps adopts the defensible portions for grievance work: connected evidence/claims/receipts, lane-specific action records, controlled status, and dossier chronology. It is not a CTI platform and will not claim graph intelligence, IOC enrichment, or actor attribution capabilities.

## CaseFile and FIRMS naming boundary

The requested names **CaseFile** and **FIRMS** are not sufficiently unique in the publicly discoverable sources reviewed for this build: multiple unrelated commercial, investigative, and government systems use similar names. CaseOps therefore does not state a feature-by-feature parity position for either product. The product benchmark is limited to general defensible case-management controls—facts/evidence separation, chronology, receipt tracking, workflow gates, report export, and measured performance. A named vendor or repository URL is required before a product-specific comparison can be added.

## Statutory SLA configuration rule

Every timer is treated as a **configurable escalation reminder**, not a guaranteed statutory adjudication deadline. The RBI’s official FAQ says a complainant must first approach the regulated entity and may approach the RBI Ombudsman when there is no reply or an unsatisfactory reply after one month. A February 2026 PIB response states CPGRAMS’ prescribed Central Government resolution timeline is 21 days. EPFO, police, NCRP/I4C, CERT-In, and state-service timers are labelled `organisation policy / reminder` unless an authoritative source specifies the applicable case-specific window.

## Client-side encryption boundary

The vault will use browser Web Crypto primitives: PBKDF2 with per-file random salt derives a non-extractable AES-GCM-256 key; each file receives a fresh random IV. Only encrypted bytes, the IV, salt, KDF metadata, digest, and minimal manifest metadata may be uploaded. The passphrase and derived key stay in browser memory only. This is zero-knowledge **for file payloads only**; titles, user-entered descriptions, claim text, and traffic metadata remain outside that guarantee unless they are separately encrypted.

## Evidence and legal handling boundary

The dossier preserves user-provided chronology, receipt references, manifest hashes, and handling notes. It is not automatically court-admissible and does not replace an advocate’s review, statutory certification, forensic acquisition process, chain-of-custody record, or a law-enforcement preservation request.

## Sources

1. https://docs.strangebee.com/thehive/user-guides/key-performance-indicators/measure-case-management-performance/
2. https://docs.opencti.io/latest/usage/case-management/
3. https://www.rbi.org.in/commonman/English/Scripts/FAQs.aspx?Id=3407
4. https://www.pib.gov.in/PressReleasePage.aspx?PRID=2226247&reg=3&lang=1
5. https://developer.mozilla.org/en-US/docs/Web/API/SubtleCrypto/deriveKey
