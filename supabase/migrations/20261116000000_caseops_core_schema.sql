-- =============================================================================
-- CaseOps: Extended Multi-Tenant Case Coordination Schema
-- Target: Supabase Postgres (PostgreSQL 15+)
-- Compatible with: 001_caseops_p0.sql (preserves public.cases.owner_id,
--   public.evidence, public.claims, public.claim_evidence, public.case_events)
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
DO $$
BEGIN
    CREATE TYPE public.user_role AS ENUM ('victim', 'advocate', 'investigator', 'org_admin');
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    email TEXT UNIQUE NOT NULL,
    full_name TEXT NOT NULL,
    masked_mobile TEXT NOT NULL,
    role public.user_role NOT NULL DEFAULT 'victim',
    org_id UUID REFERENCES public.organizations(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Case Record Extensions (non-destructive extension of 001_caseops_p0.sql public.cases)
DO $$
BEGIN
    CREATE TYPE public.fraud_category AS ENUM (
        'unauthorized_transaction',
        'card_fraud',
        'upi_phishing',
        'identity_theft',
        'loan_app_harassment',
        'investment_scam',
        'epfo_claim_block'
    );
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

DO $$
BEGIN
    CREATE TYPE public.case_status AS ENUM (
        'draft',
        'active',
        'escalated_bank_pno',
        'escalated_rbi_ombudsman',
        'escalated_ncrp',
        'pending_hearing',
        'settled',
        'closed'
    );
EXCEPTION
    WHEN duplicate_object THEN NULL;
END $$;

ALTER TABLE public.cases
    ADD COLUMN IF NOT EXISTS victim_id UUID REFERENCES public.profiles(id) ON DELETE RESTRICT,
    ADD COLUMN IF NOT EXISTS assigned_helper_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS org_id UUID REFERENCES public.organizations(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS category public.fraud_category,
    ADD COLUMN IF NOT EXISTS disputed_amount_inr NUMERIC(12, 2) NOT NULL DEFAULT 0.00,
    ADD COLUMN IF NOT EXISTS incident_date TIMESTAMPTZ,
    ADD COLUMN IF NOT EXISTS workflow_status public.case_status NOT NULL DEFAULT 'active',
    ADD COLUMN IF NOT EXISTS bank_name TEXT,
    ADD COLUMN IF NOT EXISTS card_last4 VARCHAR(4),
    ADD COLUMN IF NOT EXISTS account_number_masked TEXT,
    ADD COLUMN IF NOT EXISTS merchant_or_payee TEXT,
    ADD COLUMN IF NOT EXISTS pno_interaction_id TEXT,
    ADD COLUMN IF NOT EXISTS rbi_cms_complaint_number TEXT,
    ADD COLUMN IF NOT EXISTS ncrp_ack_number TEXT,
    ADD COLUMN IF NOT EXISTS is_deleted BOOLEAN NOT NULL DEFAULT FALSE;

CREATE INDEX IF NOT EXISTS cases_victim_id_idx ON public.cases(victim_id);
CREATE INDEX IF NOT EXISTS cases_assigned_helper_id_idx ON public.cases(assigned_helper_id);
CREATE INDEX IF NOT EXISTS cases_org_id_idx ON public.cases(org_id);

-- Authorization helpers covering both 001_caseops_p0.sql (owner_id) and multi-tenant sharing.
-- SECURITY DEFINER helpers prevent recursive RLS evaluation (PostgreSQL 42P17) on public.profiles.
CREATE OR REPLACE FUNCTION public.current_user_org_id()
RETURNS UUID
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT p.org_id
    FROM public.profiles p
    WHERE p.id = (select auth.uid());
$$;

CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS public.user_role
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT p.role
    FROM public.profiles p
    WHERE p.id = (select auth.uid());
$$;

CREATE OR REPLACE FUNCTION public.is_org_admin_of(p_org_id UUID)
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT p_org_id IS NOT NULL
       AND EXISTS (
           SELECT 1
           FROM public.profiles p
           WHERE p.id = (select auth.uid())
             AND p.org_id = p_org_id
             AND p.role = 'org_admin'
       );
$$;

REVOKE ALL ON FUNCTION public.current_user_org_id() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.current_user_org_id() TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.current_user_role() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.current_user_role() TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.is_org_admin_of(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_org_admin_of(UUID) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.has_case_access(p_case_id UUID)
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.cases c
        WHERE c.id = p_case_id
          AND (select auth.uid()) IS NOT NULL
          AND (
              c.owner_id = (select auth.uid())
              OR c.victim_id = (select auth.uid())
              OR c.assigned_helper_id = (select auth.uid())
              OR (
                  c.org_id IS NOT NULL
                  AND c.org_id = public.current_user_org_id()
                  AND public.current_user_role() IN ('advocate', 'investigator', 'org_admin')
              )
          )
    );
$$;

CREATE OR REPLACE FUNCTION public.can_write_case(p_case_id UUID)
RETURNS BOOLEAN
LANGUAGE SQL
STABLE
SECURITY DEFINER
SET search_path = public, auth
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.cases c
        WHERE c.id = p_case_id
          AND (select auth.uid()) IS NOT NULL
          AND (
              c.owner_id = (select auth.uid())
              OR c.victim_id = (select auth.uid())
              OR c.assigned_helper_id = (select auth.uid())
          )
    );
$$;

-- 4. Chronological Timeline Events
CREATE TABLE IF NOT EXISTS public.timeline_events (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    case_id UUID NOT NULL REFERENCES public.cases(id) ON DELETE CASCADE,
    event_date TIMESTAMPTZ NOT NULL,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    source_type TEXT NOT NULL,
    source_reference TEXT,
    evidence_id UUID REFERENCES public.evidence(id) ON DELETE SET NULL,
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
    case_id UUID NOT NULL REFERENCES public.cases(id) ON DELETE RESTRICT,
    actor_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE RESTRICT,
    actor_role TEXT NOT NULL,
    action TEXT NOT NULL,
    details_sanitized TEXT NOT NULL,
    payload_hash CHAR(64) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Strict immutability: revoke mutation grants AND enforce trigger at DB level
REVOKE UPDATE, DELETE ON public.audit_logs FROM PUBLIC, authenticated, anon;

CREATE OR REPLACE FUNCTION public.reject_audit_log_mutation()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    RAISE EXCEPTION 'audit_logs are append-only' USING ERRCODE = '55000';
END;
$$;

DROP TRIGGER IF EXISTS audit_logs_immutable ON public.audit_logs;
CREATE TRIGGER audit_logs_immutable
    BEFORE UPDATE OR DELETE ON public.audit_logs
    FOR EACH ROW EXECUTE FUNCTION public.reject_audit_log_mutation();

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

-- Organizations RLS
DROP POLICY IF EXISTS "Org members can view their organization" ON public.organizations;
CREATE POLICY "Org members can view their organization"
ON public.organizations FOR SELECT TO authenticated
USING (id = public.current_user_org_id());

DROP POLICY IF EXISTS "Org admins can update their organization" ON public.organizations;
CREATE POLICY "Org admins can update their organization"
ON public.organizations FOR UPDATE TO authenticated
USING (public.is_org_admin_of(id))
WITH CHECK (public.is_org_admin_of(id));

-- Profiles RLS (uses SECURITY DEFINER helpers to avoid 42P17 recursion)
DROP POLICY IF EXISTS "Users can view own profile or same-org members" ON public.profiles;
CREATE POLICY "Users can view own profile or same-org members"
ON public.profiles FOR SELECT TO authenticated
USING (
    id = (select auth.uid())
    OR (
        org_id IS NOT NULL
        AND org_id = public.current_user_org_id()
    )
);

-- Self-signup profiles are restricted to the lowest-privilege role with no org assignment.
DROP POLICY IF EXISTS "Users can create own profile" ON public.profiles;
CREATE POLICY "Users can create own profile"
ON public.profiles FOR INSERT TO authenticated
WITH CHECK (
    id = (select auth.uid())
    AND role = 'victim'
    AND org_id IS NULL
);

-- Authenticated users cannot escalate role or reassign org_id on their own profile.
DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
CREATE POLICY "Users can update own profile"
ON public.profiles FOR UPDATE TO authenticated
USING (id = (select auth.uid()))
WITH CHECK (
    id = (select auth.uid())
    AND role = public.current_user_role()
    AND org_id IS NOT DISTINCT FROM public.current_user_org_id()
);

CREATE OR REPLACE FUNCTION public.protect_profile_privilege_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
    IF current_user IN ('authenticated', 'anon') THEN
        IF NEW.role IS DISTINCT FROM OLD.role OR NEW.org_id IS DISTINCT FROM OLD.org_id THEN
            RAISE EXCEPTION 'Authenticated users cannot modify role or org_id'
                USING ERRCODE = '42501';
        END IF;
    END IF;
    NEW.updated_at := NOW();
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS profiles_protect_privilege_columns ON public.profiles;
CREATE TRIGGER profiles_protect_privilege_columns
    BEFORE UPDATE ON public.profiles
    FOR EACH ROW EXECUTE FUNCTION public.protect_profile_privilege_columns();

-- Extended Cases RLS (supplements 001_caseops_p0.sql "case owner manages own case")
DROP POLICY IF EXISTS "Users can view their own cases or assigned helper cases" ON public.cases;
CREATE POLICY "Users can view their own cases or assigned helper cases"
ON public.cases FOR SELECT TO authenticated
USING (public.has_case_access(id));

DROP POLICY IF EXISTS "Case owners and assigned advocates can update active cases" ON public.cases;
CREATE POLICY "Case owners and assigned advocates can update active cases"
ON public.cases FOR UPDATE TO authenticated
USING (public.can_write_case(id))
WITH CHECK (public.can_write_case(id));

-- Timeline Events RLS
DROP POLICY IF EXISTS "Users can view timeline events for accessible cases" ON public.timeline_events;
CREATE POLICY "Users can view timeline events for accessible cases"
ON public.timeline_events FOR SELECT TO authenticated
USING (public.has_case_access(case_id));

DROP POLICY IF EXISTS "Authorized users can insert timeline events for writable cases" ON public.timeline_events;
CREATE POLICY "Authorized users can insert timeline events for writable cases"
ON public.timeline_events FOR INSERT TO authenticated
WITH CHECK (public.can_write_case(case_id));

-- Evidence Files RLS
DROP POLICY IF EXISTS "Users can view evidence only for cases they have access to" ON public.evidence_files;
CREATE POLICY "Users can view evidence only for cases they have access to"
ON public.evidence_files FOR SELECT TO authenticated
USING (public.has_case_access(case_id));

DROP POLICY IF EXISTS "Authorized users can upload evidence to their cases" ON public.evidence_files;
CREATE POLICY "Authorized users can upload evidence to their cases"
ON public.evidence_files FOR INSERT TO authenticated
WITH CHECK (
    (select auth.uid()) = uploader_id
    AND public.can_write_case(case_id)
);

-- Escalations RLS
DROP POLICY IF EXISTS "Users can view escalations for accessible cases" ON public.escalations;
CREATE POLICY "Users can view escalations for accessible cases"
ON public.escalations FOR SELECT TO authenticated
USING (public.has_case_access(case_id));

DROP POLICY IF EXISTS "Authorized users can create escalations for writable cases" ON public.escalations;
CREATE POLICY "Authorized users can create escalations for writable cases"
ON public.escalations FOR INSERT TO authenticated
WITH CHECK (public.can_write_case(case_id));

DROP POLICY IF EXISTS "Authorized users can update escalations for writable cases" ON public.escalations;
CREATE POLICY "Authorized users can update escalations for writable cases"
ON public.escalations FOR UPDATE TO authenticated
USING (public.can_write_case(case_id))
WITH CHECK (public.can_write_case(case_id));

-- Audit Logs RLS (strict: must be actor AND have case access)
DROP POLICY IF EXISTS "Actors can read audit logs for cases they have permission to access" ON public.audit_logs;
CREATE POLICY "Actors can read audit logs for cases they have permission to access"
ON public.audit_logs FOR SELECT TO authenticated
USING (public.has_case_access(case_id));

DROP POLICY IF EXISTS "Authenticated system actors can append audit logs" ON public.audit_logs;
CREATE POLICY "Authenticated system actors can append audit logs"
ON public.audit_logs FOR INSERT TO authenticated
WITH CHECK (
    (select auth.uid()) = actor_id
    AND public.has_case_access(case_id)
    AND actor_role = public.current_user_role()::text
);

-- Consent Records RLS
DROP POLICY IF EXISTS "Users can view consent records for accessible cases" ON public.consent_records;
CREATE POLICY "Users can view consent records for accessible cases"
ON public.consent_records FOR SELECT TO authenticated
USING (
    victim_id = (select auth.uid())
    OR public.has_case_access(case_id)
);

DROP POLICY IF EXISTS "Victims can record consent for their own cases" ON public.consent_records;
CREATE POLICY "Victims can record consent for their own cases"
ON public.consent_records FOR INSERT TO authenticated
WITH CHECK (
    victim_id = (select auth.uid())
    AND public.can_write_case(case_id)
);

DROP POLICY IF EXISTS "Victims can revoke their own consent" ON public.consent_records;
CREATE POLICY "Victims can revoke their own consent"
ON public.consent_records FOR UPDATE TO authenticated
USING (victim_id = (select auth.uid()))
WITH CHECK (victim_id = (select auth.uid()));

-- Restrict authenticated updates on consent_records to revocation (revoked_at) only.
CREATE OR REPLACE FUNCTION public.restrict_consent_record_update()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
    IF current_user IN ('authenticated', 'anon') THEN
        IF NEW.id IS DISTINCT FROM OLD.id
           OR NEW.case_id IS DISTINCT FROM OLD.case_id
           OR NEW.victim_id IS DISTINCT FROM OLD.victim_id
           OR NEW.consent_purpose IS DISTINCT FROM OLD.consent_purpose
           OR NEW.granted_at IS DISTINCT FROM OLD.granted_at
           OR NEW.ip_address_masked IS DISTINCT FROM OLD.ip_address_masked THEN
            RAISE EXCEPTION 'Only revoked_at may be updated on consent_records'
                USING ERRCODE = '42501';
        END IF;
        IF OLD.revoked_at IS NOT NULL AND NEW.revoked_at IS DISTINCT FROM OLD.revoked_at THEN
            RAISE EXCEPTION 'Revoked consent records cannot be modified'
                USING ERRCODE = '55000';
        END IF;
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS consent_records_restrict_update ON public.consent_records;
CREATE TRIGGER consent_records_restrict_update
    BEFORE UPDATE ON public.consent_records
    FOR EACH ROW EXECUTE FUNCTION public.restrict_consent_record_update();
