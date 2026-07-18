begin;

select plan(11);

select ok(has_table_privilege('authenticated', 'public.notifications', 'SELECT'), 'authenticated can select notifications subject to RLS');
select ok(has_column_privilege('authenticated', 'public.notifications', 'read_at', 'UPDATE'), 'authenticated can update read_at');
select ok(not has_column_privilege('authenticated', 'public.notifications', 'type', 'UPDATE'), 'authenticated cannot update notification type');
select ok(not has_column_privilege('authenticated', 'public.notifications', 'actor_id', 'UPDATE'), 'authenticated cannot update actor_id');
select ok(not has_column_privilege('authenticated', 'public.notifications', 'event_id', 'UPDATE'), 'authenticated cannot update event_id');
select ok(not has_column_privilege('authenticated', 'public.notifications', 'comment_id', 'UPDATE'), 'authenticated cannot update comment_id');

set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select throws_ok(
  $$select count(*) from public.notifications$$,
  '42501',
  'permission denied for table notifications',
  'anon cannot read notifications'
);

reset role;
set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}',
  true
);
select is((select count(*) from public.notifications), 0::bigint, 'a different user cannot read the recipient notification');

reset role;
set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}',
  true
);
select is((select count(*) from public.notifications), 1::bigint, 'recipient can read their notification');
select lives_ok(
  $$update public.notifications set read_at = now() where id = 'd1111111-1111-4111-8111-111111111111'$$,
  'recipient can mark read_at'
);
select throws_ok(
  $$update public.notifications set type = 'followed' where id = 'd1111111-1111-4111-8111-111111111111'$$,
  '42501',
  'permission denied for table notifications',
  'recipient cannot modify notification business fields'
);

select * from finish();
rollback;
