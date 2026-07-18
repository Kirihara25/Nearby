begin;

select plan(22);

select ok(has_function_privilege('anon', to_regprocedure('public.nearby_events(double precision,double precision,double precision,public.event_category[],integer)'), 'EXECUTE'), 'anon can call nearby_events');
select ok(has_function_privilege('anon', to_regprocedure('public.events_in_bbox(double precision,double precision,double precision,double precision,public.event_category[],text,integer)'), 'EXECUTE'), 'anon can call events_in_bbox');
select ok(has_function_privilege('anon', to_regprocedure('public.get_event_detail(uuid,uuid)'), 'EXECUTE'), 'anon can call get_event_detail');

select ok(not has_function_privilege('anon', to_regprocedure('public.create_event(uuid,text,text,public.event_category,double precision,double precision,text,timestamp with time zone,timestamp with time zone,text[])'), 'EXECUTE'), 'anon cannot call create_event');
select ok(not has_function_privilege('anon', to_regprocedure('public.update_event(uuid,uuid,jsonb)'), 'EXECUTE'), 'anon cannot call update_event');
select ok(not has_function_privilege('anon', to_regprocedure('public.delete_event(uuid,uuid)'), 'EXECUTE'), 'anon cannot call delete_event');
select ok(not has_function_privilege('anon', to_regprocedure('public.end_event(uuid,uuid)'), 'EXECUTE'), 'anon cannot call end_event');
select ok(not has_function_privilege('anon', to_regprocedure('public.create_comment(uuid,uuid,text)'), 'EXECUTE'), 'anon cannot call create_comment');
select ok(not has_function_privilege('anon', to_regprocedure('public.delete_comment(uuid,uuid)'), 'EXECUTE'), 'anon cannot call delete_comment');
select ok(not has_function_privilege('anon', to_regprocedure('public.like_event(uuid,uuid)'), 'EXECUTE'), 'anon cannot call like_event');
select ok(not has_function_privilege('anon', to_regprocedure('public.follow_user(uuid,uuid)'), 'EXECUTE'), 'anon cannot call follow_user');

select ok(has_function_privilege('authenticated', to_regprocedure('public.create_event(uuid,text,text,public.event_category,double precision,double precision,text,timestamp with time zone,timestamp with time zone,text[])'), 'EXECUTE'), 'authenticated can call create_event');
select ok(has_function_privilege('authenticated', to_regprocedure('public.update_event(uuid,uuid,jsonb)'), 'EXECUTE'), 'authenticated can call update_event');
select ok(has_function_privilege('authenticated', to_regprocedure('public.delete_event(uuid,uuid)'), 'EXECUTE'), 'authenticated can call delete_event');
select ok(has_function_privilege('authenticated', to_regprocedure('public.end_event(uuid,uuid)'), 'EXECUTE'), 'authenticated can call end_event');
select ok(has_function_privilege('authenticated', to_regprocedure('public.create_comment(uuid,uuid,text)'), 'EXECUTE'), 'authenticated can call create_comment');
select ok(has_function_privilege('authenticated', to_regprocedure('public.delete_comment(uuid,uuid)'), 'EXECUTE'), 'authenticated can call delete_comment');
select ok(has_function_privilege('authenticated', to_regprocedure('public.like_event(uuid,uuid)'), 'EXECUTE'), 'authenticated can call like_event');
select ok(has_function_privilege('authenticated', to_regprocedure('public.follow_user(uuid,uuid)'), 'EXECUTE'), 'authenticated can call follow_user');

select ok(not has_function_privilege('authenticated', to_regprocedure('public.set_updated_at()'), 'EXECUTE'), 'authenticated cannot call trigger helper directly');
select ok(not has_function_privilege('authenticated', to_regprocedure('public.handle_new_user()'), 'EXECUTE'), 'authenticated cannot call auth trigger helper directly');
select ok(not has_function_privilege('anon', to_regprocedure('public.delete_comment(uuid,uuid)'), 'EXECUTE'), 'RPC denylist remains explicit for anon');

select * from finish();
rollback;

