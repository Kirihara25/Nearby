begin;

select plan(18);

select ok((select relrowsecurity from pg_class where oid = 'public.profiles'::regclass), 'profiles has RLS enabled');
select ok((select relrowsecurity from pg_class where oid = 'public.events'::regclass), 'events has RLS enabled');
select ok((select relrowsecurity from pg_class where oid = 'public.event_images'::regclass), 'event_images has RLS enabled');
select ok((select relrowsecurity from pg_class where oid = 'public.comments'::regclass), 'comments has RLS enabled');
select ok((select relrowsecurity from pg_class where oid = 'public.event_likes'::regclass), 'event_likes has RLS enabled');
select ok((select relrowsecurity from pg_class where oid = 'public.event_bookmarks'::regclass), 'event_bookmarks has RLS enabled');
select ok((select relrowsecurity from pg_class where oid = 'public.follows'::regclass), 'follows has RLS enabled');
select ok((select relrowsecurity from pg_class where oid = 'public.notifications'::regclass), 'notifications has RLS enabled');

select is(
  (select count(*)::integer from pg_policies where schemaname = 'public' and tablename = 'comments' and policyname = 'comments_read'),
  1,
  'comments_read policy exists exactly once'
);
select is(
  (select count(*)::integer from pg_policies where schemaname = 'public' and tablename = 'notifications' and policyname = 'notifications_self_update'),
  1,
  'notification update policy exists exactly once'
);
select ok(not has_schema_privilege('anon', 'public', 'CREATE'), 'anon cannot create objects in public');
select ok(not has_schema_privilege('authenticated', 'public', 'CREATE'), 'authenticated cannot create objects in public');
select ok(not has_table_privilege('authenticated', 'public.events', 'INSERT'), 'authenticated cannot bypass create_event with direct inserts');
select ok(not has_table_privilege('authenticated', 'public.events', 'UPDATE'), 'authenticated cannot bypass event lifecycle RPCs with direct updates');
select ok(not has_table_privilege('authenticated', 'public.event_images', 'INSERT'), 'authenticated cannot attach images outside event RPCs');
select ok(not has_table_privilege('authenticated', 'public.event_images', 'UPDATE'), 'authenticated cannot mutate event images directly');
select ok(not has_table_privilege('authenticated', 'public.comments', 'INSERT'), 'authenticated cannot bypass create_comment with direct inserts');
select ok(not has_table_privilege('authenticated', 'public.comments', 'UPDATE'), 'authenticated cannot bypass delete_comment with direct updates');

select * from finish();
rollback;
