begin;

select plan(6);

set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select is(
  (select count(*) from public.comments where id = 'c1111111-1111-4111-8111-111111111111'),
  1::bigint,
  'anon can read a live comment on a public event'
);
select is(
  (select count(*) from public.comments where id = 'c2222222-2222-4222-8222-222222222222'),
  0::bigint,
  'anon cannot read comments belonging to a deleted event'
);
select is(
  (select count(*) from public.comments where id = 'c3333333-3333-4333-8333-333333333333'),
  0::bigint,
  'anon cannot read a soft-deleted comment'
);

reset role;
set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}',
  true
);
select is(
  (select count(*) from public.comments where id = 'c1111111-1111-4111-8111-111111111111'),
  1::bigint,
  'authenticated comment author can read the public comment'
);
select is(
  (select count(*) from public.comments where id = 'c2222222-2222-4222-8222-222222222222'),
  0::bigint,
  'comment author cannot read a comment after someone else deletes the parent event'
);

reset role;
set local role authenticated;
select set_config(
  'request.jwt.claims',
  '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}',
  true
);
select is(
  (select count(*) from public.comments where id = 'c2222222-2222-4222-8222-222222222222'),
  0::bigint,
  'event owner also cannot read comments after deleting the parent event'
);

select * from finish();
rollback;
