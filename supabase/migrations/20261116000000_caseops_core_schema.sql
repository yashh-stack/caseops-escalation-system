-- =============================================================================
-- CaseOps: Production Database Migration
-- Target: Supabase Postgres (PostgreSQL 15+)
-- Focus: Strict Multi-Tenant Isolation, Row Level Security (RLS), Immutability
-- Legal Compliance: DPDP Act 2023, RBI Ombudsman Framework, I4C / NCRP
-- =============================================================================

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. Organizations (NGOs, Legal Aid Centers, Cyber Clinics)
CREATE TABLE IF NOT EXISTS public.organizations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL,
    slug TEXT UNIQUE NOT NULL,
    registration_number TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. User Profiles & RBAC
CREATE TYPE user_role AS ENUM ('victim', 'advocate', 'investigator', 'org_admin');

CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    email TEXT UNIQUE NOT NULL,
    full_name TEXT NOT NULL,
    masked_mobile TEXT NOT NULL,
    role user_role NOT NULL DEFAULT 'victim',
    org_id UUID REFERENCES public.organizations(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Case Records
CREATE TYPE fraud_category AS ENUM (
    'unauthorized_transaction',
    'card_fraud',
    'upi_phishing',
    'identity_theft',
    'loan_app_harassment',
    'investment_scam',
    'epfo_claim_block'
);

CREATE TYPE case_status AS ENUM (
    'draft',
    'active',
    'escalated_bank_pno',
    'escalated_rbi_ombudsman',
    'escalated_ncrp',
    'pending_hearing',
    'settled',
    'closed'
);

CREATE TABLE IF NOT EXISTS public.cases (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    victim_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
    assigned_helper_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    org_id UUID REFERENCES public.organizations(id) ON DELETE SET NULL,
    title TEXT NOT NULL,
    category fraud_category NOT NULL,
    disputed_amount_inr NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    incident_date TIMESTAMPTZ NOT NULL,
    status case_status NOT NULL DEFAULT 'draft',
    bank_name TEXT NOT NULL,
    card_last4 VARCHAR(4),
    account_number_masked TEXT,
    merchant_or_payee TEXT,
    pno_interaction_id TEXT,
    rbi_cms_complaint_number TEXT,
    ncrp_ack_number TEXT,
    is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Chronological Timeline Events
CREATE TABLE IF NOT EXISTS public.timeline_events (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    case_id UUID NOT NULL REFERENCES public.cases(id) ON DELETE CASCADE,
    event_date TIMESTAMPTZ NOT NULL,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    source_type TEXT NOT NULL,
    source_reference TEXT,
    evidence_id UUID,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Evidence Files (Hash-verified, strict access)
CREATE TABLE IF NOT EXISTS public.evidence_files (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    case_id UUID NOT NULL REFERENCES public.cases(id) ON DELETE CASCADE,
    uploader_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
    file_name TEXT NOT NULL,
    file_size_bytes BIGINT NOT NULL CHECK (file_size_bytes <= 5242880), -- 5MB portal ceiling
    mime_type TEXT NOT NULL,
    sha256_hash CHAR(64) NOT NULL,
    storage_path TEXT NOT NULL,
    verified_integrity BOOLEAN NOT NULL DEFAULT TRUE,
    retention_expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '3 years'),
    is_deleted BOOLEAN NOT NULL DEFAULT FALSE,
    uploaded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Statutory Escalation Log
CREATE TABLE IF NOT EXISTS public.escalations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    case_id UUID NOT NULL REFERENCES public.cases(id) ON DELETE CASCADE,
    level TEXT NOT NULL,
    destination_authority TEXT NOT NULL,
    reference_number TEXT NOT NULL,
    filing_date TIMESTAMPTZ NOT NULL,
    statutory_deadline_date TIMESTAMPTZ NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending_response',
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. Immutable Audit Trail (DPDP Section 8 - Accountability)
CREATE TABLE IF NOT EXISTS public.audit_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    case_id UUID NOT NULL,
    actor_id UUID NOT NULL,
    actor_role TEXT NOT NULL,
    action TEXT NOT NULL,
    details_sanitized TEXT NOT NULL,
    payload_hash CHAR(64) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Strict immutability: NEVER allow UPDATE or DELETE on audit logs
REVOKE UPDATE, DELETE ON public.audit_logs FROM PUBLIC, authenticated, anon;

-- 8. Consent Ledger (DPDP Section 6 - Informed Consent)
CREATE TABLE IF NOT EXISTS public.consent_records (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    case_id UUID NOT NULL REFERENCES public.cases(id) ON DELETE CASCADE,
    victim_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
    consent_purpose TEXT NOT NULL,
    granted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    revoked_at TIMESTAMPTZ,
    ip_address_masked TEXT NOT NULL
);

-- =============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- =============================================================================

ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.timeline_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.evidence_files ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.escalations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.consent_records ENABLE ROW LEVEL SECURITY;

-- Cases RLS
CREATE POLICY "Users can view their own cases or assigned helper cases"
ON public.cases FOR SELECT
USING (
    auth.uid() = victim_id
    OR auth.uid() = assigned_helper_id
    OR (
        org_id IS NOT NULL AND
        EXISTS (
            SELECT 1 FROM public.profiles p
            WHERE p.id = auth.uid()
            AND p.org_id = cases.org_id
            AND p.role IN ('advocate', 'investigator', 'org_admin')
        )
    )
);

CREATE POLICY "Victims can create their own cases"
ON public.cases FOR INSERT
WITH CHECK (auth.uid() = victim_id);

CREATE POLICY "Case owners and assigned advocates can update active cases"
ON public.cases FOR UPDATE
USING (auth.uid() = victim_id OR auth.uid() = assigned_helper_id)
WITH CHECK (auth.uid() = victim_id OR auth.uid() = assigned_helper_id);

-- Evidence Files RLS
CREATE POLICY "Users can view evidence only for cases they have access to"
ON public.evidence_files FOR SELECT
USING (
    EXISTS (
        SELECT 1 FROM public.cases c
        WHERE c.id = evidence_files.case_id
        AND (
            c.victim_id = auth.uid()
            OR c.assigned_helper_id = auth.uid()
            OR (
                c.org_id IS NOT NULL AND
                EXISTS (
                    SELECT 1 FROM public.profiles p
                    WHERE p.id = auth.uid()
                    AND p.org_id = c.org_id
                    AND p.role IN ('advocate', 'investigator', 'org_admin')
                )
            )
        )
    )
);

CREATE POLICY "Authorized users can upload evidence to their cases"
ON public.evidence_files FOR INSERT
WITH CHECK (
    auth.uid() = uploader_id AND
    EXISTS (
        SELECT 1 FROM public.cases c
        WHERE c.id = evidence_files.case_id
        AND (c.victim_id = auth.uid() OR c.assigned_helper_id = auth.uid())
    )
);

-- Audit Logs RLS
CREATE POLICY "Actors can read audit logs for cases they have permission to access"
ON public.audit_logs FOR SELECT
USING (
    EXISTS (
        SELECT 1 FROM public.cases c
        WHERE c.id = audit_logs.case_id
        AND (c.victim_id = auth.uid() OR c.assigned_helper_id = auth.uid())
    )
);

CREATE POLICY "Authenticated system actors can append audit logs"
ON public.audit_logs FOR INSERT
WITH CHECK (auth.uid() = actor_id);
