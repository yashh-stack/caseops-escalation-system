create extension if not exists pgcrypto;

create table if not exists public.cases (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete restrict,
  title text not null check (char_length(title) between 3 and 180),
  status text not null default 'active' check (status in ('active', 'monitoring', 'closed')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists cases_owner_id_idx on public.cases(owner_id);

create table if not exists public.evidence (
  id uuid primary key,
  case_id uuid not null references public.cases(id) on delete restrict,
  status text not null default 'staging' check (status in ('staging', 'available')),
  encryption_version text not null check (char_length(encryption_version) between 3 and 64),
  metadata_ciphertext_base64 text not null,
  metadata_iv_base64 text not null,
  payload_iv_base64 text not null,
  salt_base64 text not null,
  kdf_iterations integer not null check (kdf_iterations >= 310000 and kdf_iterations <= 2000000),
  ciphertext_sha256 text not null check (ciphertext_sha256 ~ '^[a-f0-9]{64}$'),
  ciphertext_bytes integer not null check (ciphertext_bytes > 0 and ciphertext_bytes <= 10485760),
  storage_path text not null unique check (storage_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}/[0-9a-f-]{36}\\.bin$'),
  created_at timestamptz not null default now()
);
create index if not exists evidence_case_id_idx on public.evidence(case_id);

create table if not exists public.claims (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.cases(id) on delete restrict,
  body_ciphertext_base64 text not null,
  classification text not null check (classification in ('fact', 'provider_confirmed', 'victim_observation', 'hypothesis')),
  severity text not null default 'routine' check (severity in ('routine', 'material', 'serious')),
  created_at timestamptz not null default now()
);
create index if not exists claims_case_id_idx on public.claims(case_id);

create table if not exists public.claim_evidence (
  claim_id uuid not null references public.claims(id) on delete restrict,
  evidence_id uuid not null references public.evidence(id) on delete restrict,
  created_at timestamptz not null default now(),
  primary key (claim_id, evidence_id),
  constraint claim_evidence_unique unique (claim_id, evidence_id)
);

create table if not exists public.case_events (
  id uuid primary key default gen_random_uuid(),
  case_id uuid not null references public.cases(id) on delete restrict,
  actor_id uuid not null references auth.users(id) on delete restrict,
  action text not null check (char_length(action) between 3 and 120),
  before_hash text,
  after_hash text,
  previous_event_hash text,
  event_hash text not null unique check (event_hash ~ '^[a-f0-9]{64}$'),
  occurred_at timestamptz not null default clock_timestamp()
);
create index if not exists case_events_case_id_occurred_at_idx on public.case_events(case_id, occurred_at, id);

create or replace function public.owns_case(p_case_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, auth
as $$
  select exists (
    select 1 from public.cases
    where id = p_case_id and owner_id = (select auth.uid())
  );
$$;

create or replace function public.append_case_event(
  p_case_id uuid,
  p_action text,
  p_before_hash text default null,
  p_after_hash text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, auth, extensions
as $$
declare
  v_previous_hash text;
  v_event_hash text;
  v_occurred_at timestamptz := clock_timestamp();
  v_event_id uuid := gen_random_uuid();
begin
  if auth.uid() is null or not public.owns_case(p_case_id) then
    raise exception 'case access denied' using errcode = '42501';
  end if;
  perform 1 from public.cases where id = p_case_id for update;
  select event_hash into v_previous_hash from public.case_events where case_id = p_case_id order by occurred_at desc, id desc limit 1;
  v_event_hash := encode(digest(concat_ws('|', coalesce(v_previous_hash, ''), auth.uid()::text, p_action, coalesce(p_before_hash, ''), coalesce(p_after_hash, ''), to_char(v_occurred_at, 'YYYY-MM-DD"T"HH24:MI:SS.USOF')), 'sha256'), 'hex');
  insert into public.case_events(id, case_id, actor_id, action, before_hash, after_hash, previous_event_hash, event_hash, occurred_at)
  values (v_event_id, p_case_id, auth.uid(), p_action, p_before_hash, p_after_hash, v_previous_hash, v_event_hash, v_occurred_at);
  return jsonb_build_object('id', v_event_id, 'event_hash', v_event_hash, 'previous_event_hash', v_previous_hash, 'occurred_at', v_occurred_at);
end;
$$;

create or replace function public.finalize_evidence(p_evidence_id uuid, p_ciphertext_sha256 text)
returns void
language plpgsql
security definer
set search_path = public, auth
as $$
declare v_evidence public.evidence;
begin
  select e.* into v_evidence from public.evidence e join public.cases c on c.id = e.case_id where e.id = p_evidence_id and c.owner_id = auth.uid() for update;
  if not found or v_evidence.status <> 'staging' then raise exception 'evidence access denied' using errcode = '42501'; end if;
  if v_evidence.ciphertext_sha256 <> p_ciphertext_sha256 then raise exception 'ciphertext mismatch' using errcode = '22000'; end if;
  update public.evidence set status = 'available' where id = p_evidence_id;
  perform public.append_case_event(v_evidence.case_id, 'evidence.upload_finalized', encode(digest('staging', 'sha256'), 'hex'), p_ciphertext_sha256);
end;
$$;

create or replace function public.record_case_created_event()
returns trigger
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_occurred_at timestamptz := clock_timestamp();
  v_after_hash text := encode(digest(new.title, 'sha256'), 'hex');
  v_event_hash text;
begin
  v_event_hash := encode(digest(concat_ws('|', '', new.owner_id::text, 'case.created', '', v_after_hash, to_char(v_occurred_at, 'YYYY-MM-DD"T"HH24:MI:SS.USOF')), 'sha256'), 'hex');
  insert into public.case_events(case_id, actor_id, action, after_hash, event_hash, occurred_at)
  values (new.id, new.owner_id, 'case.created', v_after_hash, v_event_hash, v_occurred_at);
  return new;
end;
$$;

create or replace function public.record_evidence_staged_event()
returns trigger
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  v_actor_id uuid;
  v_occurred_at timestamptz := clock_timestamp();
  v_previous_hash text;
  v_event_hash text;
begin
  perform 1 from public.cases where id = new.case_id for update;
  select owner_id into v_actor_id from public.cases where id = new.case_id;
  select event_hash into v_previous_hash from public.case_events where case_id = new.case_id order by occurred_at desc, id desc limit 1;
  v_event_hash := encode(digest(concat_ws('|', coalesce(v_previous_hash, ''), v_actor_id::text, 'evidence.upload_staged', '', new.ciphertext_sha256, to_char(v_occurred_at, 'YYYY-MM-DD"T"HH24:MI:SS.USOF')), 'sha256'), 'hex');
  insert into public.case_events(case_id, actor_id, action, after_hash, previous_event_hash, event_hash, occurred_at)
  values (new.case_id, v_actor_id, 'evidence.upload_staged', new.ciphertext_sha256, v_previous_hash, v_event_hash, v_occurred_at);
  return new;
end;
$$;

drop trigger if exists cases_append_created_event on public.cases;
create trigger cases_append_created_event after insert on public.cases for each row execute function public.record_case_created_event();
drop trigger if exists evidence_append_staged_event on public.evidence;
create trigger evidence_append_staged_event after insert on public.evidence for each row execute function public.record_evidence_staged_event();

create or replace function public.reject_case_event_mutation()
returns trigger language plpgsql as $$ begin raise exception 'case_events are append-only' using errcode = '55000'; end; $$;
drop trigger if exists case_events_immutable on public.case_events;
create trigger case_events_immutable before update or delete on public.case_events for each row execute function public.reject_case_event_mutation();

revoke all on public.cases, public.evidence, public.claims, public.claim_evidence, public.case_events from anon, authenticated;
grant select, insert, update on public.cases to authenticated;
grant select, insert on public.evidence to authenticated;
grant select, insert on public.claims to authenticated;
grant select, insert on public.claim_evidence to authenticated;
grant select on public.case_events to authenticated;
grant execute on function public.append_case_event(uuid, text, text, text), public.finalize_evidence(uuid, text) to authenticated;

alter table public.cases enable row level security;
alter table public.evidence enable row level security;
alter table public.claims enable row level security;
alter table public.claim_evidence enable row level security;
alter table public.case_events enable row level security;

create policy "case owner manages own case" on public.cases for all to authenticated using ((select auth.uid()) is not null and owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "case owner reads evidence" on public.evidence for select to authenticated using (public.owns_case(case_id));
create policy "case owner stages encrypted evidence" on public.evidence for insert to authenticated with check (public.owns_case(case_id));
create policy "case owner reads claims" on public.claims for select to authenticated using (public.owns_case(case_id));
create policy "case owner creates claims" on public.claims for insert to authenticated with check (public.owns_case(case_id));
create policy "case owner reads claim links" on public.claim_evidence for select to authenticated using (exists (select 1 from public.claims c where c.id = claim_id and public.owns_case(c.case_id)));
create policy "case owner creates same-case claim links" on public.claim_evidence for insert to authenticated with check (exists (select 1 from public.claims c join public.evidence e on e.id = evidence_id where c.id = claim_id and c.case_id = e.case_id and public.owns_case(c.case_id)));
create policy "case owner reads own events" on public.case_events for select to authenticated using (public.owns_case(case_id));

insert into storage.buckets (id, name, public, file_size_limit)
values ('caseops-private', 'caseops-private', false, 10485760)
on conflict (id) do update set public = false, file_size_limit = 10485760;

drop policy if exists "caseops owner uploads ciphertext" on storage.objects;
drop policy if exists "caseops owner reads ciphertext" on storage.objects;
create policy "caseops owner uploads ciphertext" on storage.objects for insert to authenticated with check (bucket_id = 'caseops-private' and (storage.foldername(name))[1] = (select auth.uid()::text));
create policy "caseops owner reads ciphertext" on storage.objects for select to authenticated using (bucket_id = 'caseops-private' and (storage.foldername(name))[1] = (select auth.uid()::text));
