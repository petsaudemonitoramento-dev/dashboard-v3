begin;
create extension if not exists pgtap with schema extensions;
select plan(8);
select has_table('app', 'management_private_note_entries', 'individual notes exist');
select ok((select relrowsecurity and relforcerowsecurity from pg_class where oid = 'app.management_private_note_entries'::regclass), 'RLS enforced');
select ok(not has_table_privilege('anon','app.management_private_note_entries','SELECT'), 'anon cannot read notes');
insert into auth.users (id,email,encrypted_password,aud,role,created_at,updated_at) values
('92000000-0000-0000-0000-000000000001','notes-a@test.local','','authenticated','authenticated',now(),now()),
('92000000-0000-0000-0000-000000000002','notes-b@test.local','','authenticated','authenticated',now(),now());
set local role authenticated;
select set_config('request.jwt.claim.sub','92000000-0000-0000-0000-000000000001',true);
insert into app.management_private_note_entries (user_id,period_start,period_end,body) values
('92000000-0000-0000-0000-000000000001','2026-01-01','2026-02-01','A'),
('92000000-0000-0000-0000-000000000001','2026-01-01','2026-02-01','B');
select is((select count(*) from app.management_private_note_entries),2::bigint,'two separate entries for same period');
select set_config('request.jwt.claim.sub','92000000-0000-0000-0000-000000000002',true);
select is((select count(*) from app.management_private_note_entries),0::bigint,'another user cannot read');
with changed as (update app.management_private_note_entries set body='C' returning id) select is((select count(*) from changed),0::bigint,'another user cannot update');
with removed as (delete from app.management_private_note_entries returning id) select is((select count(*) from removed),0::bigint,'another user cannot delete');
select set_config('request.jwt.claim.sub','92000000-0000-0000-0000-000000000001',true);
delete from app.management_private_note_entries where body='A';
select is((select count(*) from app.management_private_note_entries),1::bigint,'owner can delete only chosen note');
select * from finish();
rollback;
