begin;
select plan(10);

insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'owner@example.com'),
  ('22222222-2222-2222-2222-222222222222', 'other@example.com');
insert into public.cases (id, owner_id, title) values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '11111111-1111-1111-1111-111111111111', 'Owner case');

set local role anon;
select throws_ok($$select * from public.evidence$$, '42501', null, 'anonymous read fails closed');

set local role authenticated;
set local request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
select lives_ok($$insert into public.evidence(id, case_id, encryption_version, metadata_ciphertext_base64, metadata_iv_base64, payload_iv_base64, salt_base64, kdf_iterations, ciphertext_sha256, ciphertext_bytes, storage_path) values ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'caseops-pbkdf2-aes-gcm-2', 'ciphertext', 'metadata-iv', 'payload-iv', 'salt-value', 600000, repeat('a', 64), 1, '11111111-1111-1111-1111-111111111111/aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa/bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb.bin')$$, 'owner stages encrypted evidence');
select lives_ok($$select public.finalize_evidence('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', repeat('a', 64))$$, 'owner finalizes matching ciphertext');
select results_eq($$select status from public.evidence where id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'$$, array['available'], 'finalization transitions only to available');
select lives_ok($$select public.append_case_event('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'test.action', null, repeat('b', 64))$$, 'owner appends event');
select throws_ok($$update public.case_events set action = 'tamper'$$, '42501', null, 'direct event update is denied');

set local request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
select is_empty($$select * from public.evidence where id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'$$, 'wrong user cannot read by evidence id');
select throws_ok($$select public.finalize_evidence('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', repeat('a', 64))$$, '42501', null, 'wrong user cannot finalize evidence');
select is_empty($$select * from public.case_events where case_id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'$$, 'wrong user cannot read ledger');
select throws_ok($$insert into public.claim_evidence(claim_id, evidence_id) values (gen_random_uuid(), 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb')$$, '42501', null, 'cross-case claim link fails closed');

select * from finish();
rollback;
