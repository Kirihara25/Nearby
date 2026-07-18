begin;

select plan(15);

select is(
  (select count(*) from auth.users
   where email like '%@nearby.test'
     and id::text !~* '^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'),
  0::bigint,
  'all seed user IDs are RFC4122 version 4 UUIDs'
);

select is(
  (select count(*) from auth.users
   where email like '%@nearby.test'
     and instance_id <> '00000000-0000-0000-0000-000000000000'),
  0::bigint,
  'all seed users use the GoTrue local RFC nil instance UUID'
);

select is(
  (select count(*) from public.events
   where id::text !~* '^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'),
  0::bigint,
  'all seed event IDs are RFC4122 version 4 UUIDs'
);

select is(
  (select count(*) from public.event_images
   where id::text !~* '^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'),
  0::bigint,
  'all seed image IDs are RFC4122 version 4 UUIDs'
);

select is(
  (select count(*) from public.comments
   where id::text !~* '^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'),
  0::bigint,
  'all seed comment IDs are RFC4122 version 4 UUIDs'
);

select is(
  (select count(*) from public.notifications
   where id::text !~* '^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$'),
  0::bigint,
  'all seed notification IDs are RFC4122 version 4 UUIDs'
);

select is(
  (select count(*) from auth.users
   where email like '%@nearby.test' and confirmation_token = ''),
  3::bigint,
  'all seed users have a GoTrue-compatible confirmation token value'
);

select is(
  (select count(*) from auth.users
   where email like '%@nearby.test' and recovery_token = ''),
  3::bigint,
  'all seed users have a GoTrue-compatible recovery token value'
);

select is(
  (select count(*) from auth.users
   where email like '%@nearby.test'
     and email_change_token_new = ''
     and email_change = ''
     and email_change_token_current = ''
     and email_change_confirm_status = 0),
  3::bigint,
  'all seed users have GoTrue-compatible email change state'
);

select is(
  (select count(*)
   from auth.users u
   join auth.identities i on i.user_id = u.id and i.provider = 'email'
   where u.email like '%@nearby.test'),
  3::bigint,
  'all seed users retain a matching email identity'
);

select is(
  (select count(*)
   from public.events e
   join public.profiles p on p.id = e.creator_id),
  3::bigint,
  'all seed events retain a valid creator profile'
);

set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);

select is(
  (select count(*) from public.get_event_detail(
    'a1111111-1111-4111-8111-111111111111', null)),
  1::bigint,
  'the active seed event can be opened through the public detail RPC'
);

reset role;

select is(
  (select count(*)
   from public.follows f
   join public.events e on e.creator_id = f.following_id
   where f.follower_id = '22222222-2222-4222-8222-222222222222'
     and e.id = 'a1111111-1111-4111-8111-111111111111'),
  1::bigint,
  'the active seed event creator remains a valid follow target'
);

select is(
  (select count(*) from public.event_likes
   where event_id = 'a1111111-1111-4111-8111-111111111111'
     and user_id = '22222222-2222-4222-8222-222222222222'),
  1::bigint,
  'the active seed event remains a valid like target'
);

select is(
  (select count(*) from public.event_bookmarks
   where event_id = 'a1111111-1111-4111-8111-111111111111'
     and user_id = '33333333-3333-4333-8333-333333333333'),
  1::bigint,
  'the active seed event remains a valid bookmark target'
);

select * from finish();
rollback;
