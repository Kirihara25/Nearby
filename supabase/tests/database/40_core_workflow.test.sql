begin;

select plan(18);

-- Public read RPC excludes soft-deleted and expired events.
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select is(
  (select count(*) from public.events_in_bbox(121.40, 31.20, 121.55, 31.30, null, null, 100)
   where id = 'a1111111-1111-4111-8111-111111111111'),
  1::bigint,
  'anon can query the active event'
);
select is(
  (select count(*) from public.events_in_bbox(121.40, 31.20, 121.55, 31.30, null, null, 100)
   where id in ('a2222222-2222-4222-8222-222222222222', 'a3333333-3333-4333-8333-333333333333')),
  0::bigint,
  'anon query excludes deleted and expired events'
);

-- Alice can update only her own public profile and create an event via RPC.
reset role;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}', true);
select lives_ok(
  $$update public.profiles set display_name = 'Alice Updated' where id = '11111111-1111-4111-8111-111111111111'$$,
  'authenticated user can update their own profile'
);
select is_empty(
  $$update public.profiles set display_name = 'Compromised'
    where id = '22222222-2222-4222-8222-222222222222'
    returning id$$,
  'authenticated user cannot update another profile'
);
select lives_ok(
  $$select public.create_event(
      '11111111-1111-4111-8111-111111111111',
      'RLS workflow event',
      'Created by the authenticated database workflow test.',
      'event', 121.4750, 31.2310, 'Workflow Plaza',
      now(), now() + interval '2 hours', array[]::text[]
    )$$,
  'authenticated creator can create an event through RPC'
);
select is(
  (select count(*) from public.events where title = 'RLS workflow event'),
  1::bigint,
  'created event is queryable'
);
select set_config(
  'test.workflow_event_id',
  (select id::text from public.events where title = 'RLS workflow event'),
  true
);

-- Bob can like, but cannot delete Alice's event.
reset role;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}', true);
select lives_ok(
  $$select public.like_event(
      '22222222-2222-4222-8222-222222222222',
      current_setting('test.workflow_event_id')::uuid
    )$$,
  'authenticated user can like an active event'
);
select is(
  (select count(*) from public.event_likes l join public.events e on e.id = l.event_id
   where e.title = 'RLS workflow event' and l.user_id = '22222222-2222-4222-8222-222222222222'),
  1::bigint,
  'like relation is persisted once'
);
select throws_ok(
  $$select public.delete_event(
      '22222222-2222-4222-8222-222222222222',
      current_setting('test.workflow_event_id')::uuid
    )$$,
  'P0001', 'EVENT_NOT_FOUND',
  'user cannot delete another user event'
);

-- Carol can comment; the RPC also creates the event-owner notification.
reset role;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"33333333-3333-4333-8333-333333333333","role":"authenticated"}', true);
select lives_ok(
  $$select public.create_comment(
      '33333333-3333-4333-8333-333333333333',
      current_setting('test.workflow_event_id')::uuid,
      'Workflow test comment'
    )$$,
  'authenticated user can comment on an active event'
);
select is(
  (select count(*) from public.comments where content = 'Workflow test comment'),
  1::bigint,
  'comment is readable while the parent event is active'
);
select throws_ok(
  $$select public.delete_comment(
      '33333333-3333-4333-8333-333333333333',
      'c1111111-1111-4111-8111-111111111111'
    )$$,
  'P0001', 'FORBIDDEN',
  'user cannot delete another user comment'
);

-- Alice follows Carol, receives the comment notification, then deletes her
-- event. Its comment must immediately disappear for every client role.
reset role;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}', true);
select lives_ok(
  $$select public.follow_user('11111111-1111-4111-8111-111111111111', '33333333-3333-4333-8333-333333333333')$$,
  'authenticated user can follow another user'
);
select is(
  (select count(*) from public.follows
   where follower_id = '11111111-1111-4111-8111-111111111111'
     and following_id = '33333333-3333-4333-8333-333333333333'),
  1::bigint,
  'follow relation is persisted once'
);
select is(
  (select count(*) from public.notifications
   where recipient_id = '11111111-1111-4111-8111-111111111111'
     and type = 'event_commented'
     and actor_id = '33333333-3333-4333-8333-333333333333'),
  1::bigint,
  'comment RPC creates a notification for the event owner'
);
select lives_ok(
  $$select public.delete_event(
      '11111111-1111-4111-8111-111111111111',
      current_setting('test.workflow_event_id')::uuid
    )$$,
  'event owner can soft-delete their event'
);
select is(
  (select count(*) from public.comments where content = 'Workflow test comment'),
  0::bigint,
  'comment is hidden immediately after its parent event is deleted'
);

reset role;
set local role anon;
select set_config('request.jwt.claims', '{"role":"anon"}', true);
select is(
  (select count(*) from public.get_event_detail(
    current_setting('test.workflow_event_id')::uuid, null)),
  0::bigint,
  'anon cannot query the deleted workflow event'
);

select * from finish();
rollback;
