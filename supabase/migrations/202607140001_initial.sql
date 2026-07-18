create extension if not exists postgis with schema extensions;
create extension if not exists citext with schema extensions;
create extension if not exists pgcrypto with schema extensions;

create type public.event_category as enum ('event','music','food','exhibition','traffic','other');
create type public.event_status as enum ('active','ended');
create type public.notification_type as enum ('followed','event_commented');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete restrict,
  username extensions.citext not null unique check (username::text ~ '^[A-Za-z0-9_]{3,30}$'),
  display_name text not null check (char_length(btrim(display_name)) between 1 and 50),
  avatar_path text,
  bio text check (bio is null or char_length(bio) <= 300),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), deleted_at timestamptz
);

create table public.events (
  id uuid primary key default gen_random_uuid(), creator_id uuid not null references public.profiles(id) on delete restrict,
  title text not null check (char_length(btrim(title)) between 1 and 100),
  description text not null check (char_length(btrim(description)) between 1 and 2000),
  category public.event_category not null, status public.event_status not null default 'active',
  location extensions.geography(Point,4326) not null, address_label text check (address_label is null or char_length(address_label) <= 200),
  start_at timestamptz not null, end_at timestamptz, ended_at timestamptz,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), deleted_at timestamptz,
  check (end_at is null or end_at > start_at),
  check ((status = 'active' and ended_at is null) or (status = 'ended' and ended_at is not null))
);

create table public.event_images (
  id uuid primary key default gen_random_uuid(), event_id uuid not null references public.events(id) on delete cascade,
  storage_path text not null unique, sort_order smallint not null default 0 check (sort_order >= 0),
  alt_text text check (alt_text is null or char_length(alt_text) <= 300), width integer check (width is null or width > 0),
  height integer check (height is null or height > 0), created_at timestamptz not null default now(), unique(event_id, sort_order)
);

create table public.comments (
  id uuid primary key default gen_random_uuid(), event_id uuid not null references public.events(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete restrict,
  content text not null check (char_length(btrim(content)) between 1 and 500),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), deleted_at timestamptz
);
create table public.event_likes (
  event_id uuid not null references public.events(id) on delete cascade, user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(), primary key(event_id,user_id)
);
create table public.event_bookmarks (
  event_id uuid not null references public.events(id) on delete cascade, user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(), primary key(event_id,user_id)
);
create table public.follows (
  follower_id uuid not null references public.profiles(id) on delete cascade, following_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(), primary key(follower_id,following_id), check(follower_id <> following_id)
);
create table public.notifications (
  id uuid primary key default gen_random_uuid(), recipient_id uuid not null references public.profiles(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete set null, type public.notification_type not null,
  event_id uuid references public.events(id) on delete set null, comment_id uuid references public.comments(id) on delete set null,
  read_at timestamptz, created_at timestamptz not null default now()
);

create function public.set_updated_at() returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at = now(); return new; end $$;
create trigger profiles_updated before update on public.profiles for each row execute function public.set_updated_at();
create trigger events_updated before update on public.events for each row execute function public.set_updated_at();
create trigger comments_updated before update on public.comments for each row execute function public.set_updated_at();

create function public.handle_new_user() returns trigger language plpgsql security definer set search_path = public, extensions as $$
declare v_username text := btrim(coalesce(new.raw_user_meta_data->>'username',''));
begin
  insert into public.profiles(id,username,display_name) values(new.id,v_username,coalesce(nullif(btrim(new.raw_user_meta_data->>'display_name'),''),v_username));
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

create index events_active_location_gist on public.events using gist(location) where deleted_at is null and status='active';
create index events_active_category_time_idx on public.events(category,start_at,id) where deleted_at is null and status='active';
create index events_creator_cursor_idx on public.events(creator_id,created_at desc,id desc) where deleted_at is null;
create index comments_event_cursor_idx on public.comments(event_id,created_at desc,id desc) where deleted_at is null;
create index follows_following_cursor_idx on public.follows(following_id,created_at desc,follower_id);
create index notifications_recipient_cursor_idx on public.notifications(recipient_id,read_at,created_at desc,id desc);

create function public.create_event(p_creator_id uuid,p_title text,p_description text,p_category public.event_category,p_longitude double precision,p_latitude double precision,p_address_label text,p_start_at timestamptz,p_end_at timestamptz,p_image_paths text[] default '{}') returns jsonb
language plpgsql security invoker set search_path=public,extensions as $$
declare v_event public.events; v_path text; v_order int := 0;
begin
  if auth.uid() is distinct from p_creator_id then raise exception 'FORBIDDEN'; end if;
  if p_longitude not between -180 and 180 or p_latitude not between -90 and 90 then raise exception 'LOCATION_INVALID'; end if;
  if p_end_at is not null and p_end_at <= p_start_at then raise exception 'EVENT_TIME_INVALID'; end if;
  if cardinality(p_image_paths) > 1 then raise exception 'VALIDATION_ERROR'; end if;
  insert into events(creator_id,title,description,category,location,address_label,start_at,end_at)
  values(p_creator_id,btrim(p_title),btrim(p_description),p_category,ST_SetSRID(ST_MakePoint(p_longitude,p_latitude),4326)::geography,p_address_label,p_start_at,p_end_at) returning * into v_event;
  foreach v_path in array p_image_paths loop insert into event_images(event_id,storage_path,sort_order) values(v_event.id,v_path,v_order); v_order:=v_order+1; end loop;
  return jsonb_build_object(
    'id',v_event.id,'creatorId',v_event.creator_id,'title',v_event.title,'description',v_event.description,
    'category',v_event.category,'status','active',
    'location',jsonb_build_object('longitude',p_longitude,'latitude',p_latitude),
    'addressLabel',v_event.address_label,'startAt',v_event.start_at,'endAt',v_event.end_at,
    'imagePaths',to_jsonb(p_image_paths)
  );
end $$;

create function public.nearby_events(p_longitude double precision,p_latitude double precision,p_radius_meters double precision default 500,p_categories public.event_category[] default null,p_result_limit int default 50)
returns table(id uuid,title text,category public.event_category,longitude double precision,latitude double precision,"startAt" timestamptz,"endAt" timestamptz,"thumbnailPath" text,"distanceMeters" double precision)
language sql stable security invoker set search_path=public,extensions as $$
  with origin as (select ST_SetSRID(ST_MakePoint(p_longitude,p_latitude),4326)::geography point)
  select e.id,e.title,e.category,ST_X(e.location::geometry),ST_Y(e.location::geometry),e.start_at,e.end_at,
    (select storage_path from event_images where event_id=e.id order by sort_order limit 1),ST_Distance(e.location,o.point)
  from events e cross join origin o where e.deleted_at is null and e.status='active' and (e.end_at is null or e.end_at>now())
    and (p_categories is null or e.category=any(p_categories)) and ST_DWithin(e.location,o.point,least(greatest(p_radius_meters,50),50000))
  order by ST_Distance(e.location,o.point),e.id limit least(greatest(p_result_limit,1),100)
$$;

create function public.events_in_bbox(p_min_lng double precision,p_min_lat double precision,p_max_lng double precision,p_max_lat double precision,p_categories public.event_category[] default null,p_query_text text default null,p_result_limit int default 200)
returns table(id uuid,title text,category public.event_category,longitude double precision,latitude double precision,"startAt" timestamptz,"endAt" timestamptz,"thumbnailPath" text)
language sql stable security invoker set search_path=public,extensions as $$
  select e.id,e.title,e.category,ST_X(e.location::geometry),ST_Y(e.location::geometry),e.start_at,e.end_at,
    (select storage_path from event_images where event_id=e.id order by sort_order limit 1)
  from events e where e.deleted_at is null and e.status='active' and (e.end_at is null or e.end_at>now())
    and e.location::geometry && ST_MakeEnvelope(p_min_lng,p_min_lat,p_max_lng,p_max_lat,4326)
    and (p_categories is null or e.category=any(p_categories)) and (p_query_text is null or e.title ilike '%'||p_query_text||'%')
  order by e.start_at,e.id limit least(greatest(p_result_limit,1),500)
$$;

create function public.get_event_detail(p_event_id uuid,p_viewer_id uuid default null) returns table(data jsonb)
language sql stable security invoker set search_path=public,extensions as $$
 select jsonb_build_object('id',e.id,'creatorId',e.creator_id,'title',e.title,'description',e.description,'category',e.category,
  'effectiveStatus',case when e.deleted_at is not null then 'deleted' when e.status='ended' then 'ended' when e.end_at<=now() then 'expired' else 'active' end,
  'location',jsonb_build_object('longitude',ST_X(e.location::geometry),'latitude',ST_Y(e.location::geometry)),
  'addressLabel',e.address_label,'startAt',e.start_at,'endAt',e.end_at,'likeCount',(select count(*) from event_likes l where l.event_id=e.id),
  'commentCount',(select count(*) from comments c where c.event_id=e.id and c.deleted_at is null),
  'viewerLiked',exists(select 1 from event_likes l where l.event_id=e.id and l.user_id=p_viewer_id))
 from events e where e.id=p_event_id and (e.deleted_at is null or e.creator_id=p_viewer_id)
$$;

create function public.update_event(p_actor_id uuid,p_event_id uuid,p_patch jsonb) returns jsonb language plpgsql security invoker set search_path=public,extensions as $$
declare v_event events; v_new_start timestamptz; v_new_end timestamptz;
begin
 select * into v_event from events where id=p_event_id for update;
 if not found then raise exception 'EVENT_NOT_FOUND'; end if;
 if auth.uid() is distinct from p_actor_id or v_event.creator_id<>p_actor_id then raise exception 'FORBIDDEN'; end if;
 if v_event.deleted_at is not null or v_event.status<>'active' or (v_event.end_at is not null and v_event.end_at<=now()) then raise exception 'EVENT_NOT_ACTIVE'; end if;
 v_new_start := case when p_patch?'startAt' then (p_patch->>'startAt')::timestamptz else v_event.start_at end;
 v_new_end := case when p_patch?'endAt' then (p_patch->>'endAt')::timestamptz else v_event.end_at end;
 if v_new_end is not null and v_new_end <= v_new_start then raise exception 'EVENT_TIME_INVALID'; end if;
 update events set title=coalesce(p_patch->>'title',title),description=coalesce(p_patch->>'description',description),
 category=coalesce((p_patch->>'category')::event_category,category),address_label=case when p_patch?'addressLabel' then p_patch->>'addressLabel' else address_label end,
 start_at=v_new_start,end_at=v_new_end,
 location=case when p_patch?'location' then ST_SetSRID(ST_MakePoint((p_patch#>>'{location,longitude}')::float8,(p_patch#>>'{location,latitude}')::float8),4326)::geography else location end
 where id=p_event_id returning * into v_event;
 if p_patch?'imagePaths' then
   if jsonb_array_length(p_patch->'imagePaths') > 1 then raise exception 'VALIDATION_ERROR'; end if;
   delete from event_images where event_id=p_event_id;
   insert into event_images(event_id,storage_path,sort_order)
     select p_event_id,value,(ordinality-1)::smallint from jsonb_array_elements_text(p_patch->'imagePaths') with ordinality;
 end if;
 return jsonb_build_object(
   'id',v_event.id,'creatorId',v_event.creator_id,'title',v_event.title,'description',v_event.description,
   'category',v_event.category,'status',v_event.status,
   'location',jsonb_build_object('longitude',ST_X(v_event.location::geometry),'latitude',ST_Y(v_event.location::geometry)),
   'addressLabel',v_event.address_label,'startAt',v_event.start_at,'endAt',v_event.end_at,
   'imagePaths',(select coalesce(jsonb_agg(storage_path order by sort_order),'[]'::jsonb) from event_images where event_id=v_event.id)
 );
end $$;

create function public.delete_event(p_actor_id uuid,p_event_id uuid) returns void language plpgsql security invoker set search_path=public as $$
begin
 if auth.uid() is distinct from p_actor_id then raise exception 'FORBIDDEN'; end if;
 update events set deleted_at=coalesce(deleted_at,now()) where id=p_event_id and creator_id=p_actor_id;
 if not found then raise exception 'EVENT_NOT_FOUND'; end if;
end $$;
create function public.end_event(p_actor_id uuid,p_event_id uuid) returns jsonb language plpgsql security invoker set search_path=public as $$
declare v events;
begin
 if auth.uid() is distinct from p_actor_id then raise exception 'FORBIDDEN'; end if;
 update events set status='ended',ended_at=coalesce(ended_at,now()) where id=p_event_id and creator_id=p_actor_id and deleted_at is null returning * into v;
 if not found then raise exception 'EVENT_NOT_FOUND'; end if;
 return jsonb_build_object('id',v.id,'status','ended','endedAt',v.ended_at);
end $$;

create function public.create_comment(p_user_id uuid,p_event_id uuid,p_content text) returns jsonb language plpgsql security definer set search_path=public as $$
declare v_event events; v_comment comments;
begin
 if auth.uid() is distinct from p_user_id then raise exception 'FORBIDDEN'; end if;
 select * into v_event from events where id=p_event_id and deleted_at is null for share;
 if not found then raise exception 'EVENT_NOT_FOUND'; end if;
 if v_event.status<>'active' or (v_event.end_at is not null and v_event.end_at<=now()) then raise exception 'EVENT_NOT_ACTIVE'; end if;
 insert into comments(event_id,user_id,content) values(p_event_id,p_user_id,btrim(p_content)) returning * into v_comment;
 if v_event.creator_id<>p_user_id then insert into notifications(recipient_id,actor_id,type,event_id,comment_id) values(v_event.creator_id,p_user_id,'event_commented',p_event_id,v_comment.id); end if;
 return jsonb_build_object('id',v_comment.id,'eventId',p_event_id,'userId',p_user_id,'content',v_comment.content,'createdAt',v_comment.created_at);
end $$;

create function public.like_event(p_user_id uuid,p_event_id uuid) returns jsonb language plpgsql security invoker set search_path=public as $$
declare v_event events;
begin
 if auth.uid() is distinct from p_user_id then raise exception 'FORBIDDEN'; end if;
 select * into v_event from events where id=p_event_id and deleted_at is null;
 if not found then raise exception 'EVENT_NOT_FOUND'; end if;
 if v_event.status<>'active' or (v_event.end_at is not null and v_event.end_at<=now()) then raise exception 'EVENT_NOT_ACTIVE'; end if;
 insert into event_likes(event_id,user_id) values(p_event_id,p_user_id) on conflict do nothing;
 return jsonb_build_object('viewerLiked',true);
end $$;

create function public.follow_user(p_follower_id uuid,p_following_id uuid) returns jsonb language plpgsql security definer set search_path=public as $$
begin
 if auth.uid() is distinct from p_follower_id then raise exception 'FORBIDDEN'; end if;
 if p_follower_id=p_following_id then raise exception 'CANNOT_FOLLOW_SELF'; end if;
 if not exists(select 1 from profiles where id=p_following_id and deleted_at is null) then raise exception 'USER_NOT_FOUND'; end if;
 insert into follows values(p_follower_id,p_following_id,now()) on conflict do nothing;
 if found then insert into notifications(recipient_id,actor_id,type) values(p_following_id,p_follower_id,'followed'); end if;
 return jsonb_build_object('viewerIsFollowing',true);
end $$;

alter table profiles enable row level security; alter table events enable row level security; alter table event_images enable row level security;
alter table comments enable row level security; alter table event_likes enable row level security; alter table follows enable row level security; alter table notifications enable row level security;
alter table event_bookmarks enable row level security;
create policy profiles_read on profiles for select using(deleted_at is null or id=auth.uid());
create policy profiles_self on profiles for update using(id=auth.uid()) with check(id=auth.uid());
create policy events_read on events for select using((deleted_at is null) or creator_id=auth.uid());
create policy events_insert on events for insert with check(creator_id=auth.uid());
create policy events_owner_update on events for update using(creator_id=auth.uid()) with check(creator_id=auth.uid());
create policy images_read on event_images for select using(exists(select 1 from events e where e.id=event_id and (e.deleted_at is null or e.creator_id=auth.uid())));
create policy images_owner_all on event_images for all using(exists(select 1 from events e where e.id=event_id and e.creator_id=auth.uid())) with check(exists(select 1 from events e where e.id=event_id and e.creator_id=auth.uid()));
create policy comments_read on comments for select using(deleted_at is null);
create policy comments_insert on comments for insert with check(user_id=auth.uid());
create policy comments_owner_update on comments for update using(user_id=auth.uid()) with check(user_id=auth.uid());
create policy likes_read on event_likes for select using(true);
create policy likes_self_insert on event_likes for insert with check(user_id=auth.uid() and exists(select 1 from events e where e.id=event_id and e.deleted_at is null and e.status='active' and (e.end_at is null or e.end_at>now())));
create policy likes_self_delete on event_likes for delete using(user_id=auth.uid());
create policy bookmarks_self_read on event_bookmarks for select using(user_id=auth.uid());
create policy bookmarks_self_insert on event_bookmarks for insert with check(user_id=auth.uid() and exists(select 1 from events e where e.id=event_id and e.deleted_at is null and e.status='active' and (e.end_at is null or e.end_at>now())));
create policy bookmarks_self_delete on event_bookmarks for delete using(user_id=auth.uid());
create policy follows_read on follows for select using(true); create policy follows_self_insert on follows for insert with check(follower_id=auth.uid()); create policy follows_self_delete on follows for delete using(follower_id=auth.uid());
create policy notifications_self_read on notifications for select using(recipient_id=auth.uid()); create policy notifications_self_update on notifications for update using(recipient_id=auth.uid()) with check(recipient_id=auth.uid());

revoke execute on all functions in schema public from public;
grant execute on function create_event to authenticated; grant execute on function update_event to authenticated; grant execute on function delete_event to authenticated;
grant execute on function end_event to authenticated; grant execute on function create_comment to authenticated; grant execute on function like_event to authenticated; grant execute on function follow_user to authenticated;
grant execute on function nearby_events to anon,authenticated; grant execute on function events_in_bbox to anon,authenticated; grant execute on function get_event_detail to anon,authenticated;
