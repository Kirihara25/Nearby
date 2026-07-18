-- Integration Review: complete event details, event image storage, and durable API rate limits.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('event-images', 'event-images', true, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists event_images_owner_insert on storage.objects;
drop policy if exists event_images_owner_select on storage.objects;
drop policy if exists event_images_owner_update on storage.objects;
drop policy if exists event_images_owner_delete on storage.objects;

create policy event_images_owner_insert on storage.objects
for insert to authenticated with check (
  bucket_id = 'event-images'
  and (storage.foldername(name))[1] = 'events'
  and (storage.foldername(name))[2] = (select auth.uid()::text)
);

-- Storage upload returns object metadata, so the uploader also needs SELECT on its row.
create policy event_images_owner_select on storage.objects
for select to authenticated using (
  bucket_id = 'event-images'
  and (storage.foldername(name))[1] = 'events'
  and (storage.foldername(name))[2] = (select auth.uid()::text)
);

create policy event_images_owner_update on storage.objects
for update to authenticated using (
  bucket_id = 'event-images'
  and (storage.foldername(name))[1] = 'events'
  and (storage.foldername(name))[2] = (select auth.uid()::text)
) with check (
  bucket_id = 'event-images'
  and (storage.foldername(name))[1] = 'events'
  and (storage.foldername(name))[2] = (select auth.uid()::text)
);

create policy event_images_owner_delete on storage.objects
for delete to authenticated using (
  bucket_id = 'event-images'
  and (storage.foldername(name))[1] = 'events'
  and (storage.foldername(name))[2] = (select auth.uid()::text)
);

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table if not exists private.api_rate_limits (
  scope text not null,
  identity_hash text not null,
  window_start timestamptz not null,
  request_count integer not null check (request_count > 0),
  primary key (scope, identity_hash, window_start)
);
revoke all on private.api_rate_limits from public, anon, authenticated;

create or replace function public.consume_rate_limit(
  p_scope text,
  p_identity_hash text,
  p_limit integer,
  p_window_seconds integer
) returns boolean
language plpgsql
security definer
set search_path = public, private, pg_temp
as $$
declare
  v_window_start timestamptz;
  v_count integer;
begin
  if p_limit < 1 or p_window_seconds < 1 or char_length(p_identity_hash) <> 64 then
    raise exception 'VALIDATION_ERROR';
  end if;

  v_window_start := to_timestamp(floor(extract(epoch from clock_timestamp()) / p_window_seconds) * p_window_seconds);

  delete from private.api_rate_limits
  where scope = p_scope
    and identity_hash = p_identity_hash
    and window_start < clock_timestamp() - make_interval(secs => p_window_seconds * 2);

  insert into private.api_rate_limits as limits (scope, identity_hash, window_start, request_count)
  values (p_scope, p_identity_hash, v_window_start, 1)
  on conflict (scope, identity_hash, window_start) do update
    set request_count = limits.request_count + 1
    where limits.request_count < p_limit
  returning request_count into v_count;

  return v_count is not null;
end $$;

revoke execute on function public.consume_rate_limit(text,text,integer,integer) from public;
grant execute on function public.consume_rate_limit(text,text,integer,integer) to anon, authenticated;

create or replace function private.user_owns_event_image(p_user_id uuid, p_path text)
returns boolean
language sql
stable
security definer
set search_path = storage, public, pg_temp
as $$
  select exists (
    select 1 from storage.objects
    where bucket_id = 'event-images'
      and name = p_path
      and owner_id = p_user_id::text
      and (storage.foldername(name))[1] = 'events'
      and (storage.foldername(name))[2] = p_user_id::text
  );
$$;
revoke execute on function private.user_owns_event_image(uuid,text) from public, anon, authenticated;

create or replace function public.create_event(
  p_creator_id uuid,
  p_title text,
  p_description text,
  p_category public.event_category,
  p_longitude double precision,
  p_latitude double precision,
  p_address_label text,
  p_start_at timestamptz,
  p_end_at timestamptz,
  p_image_paths text[] default '{}'
) returns jsonb
language plpgsql
security definer
set search_path=public,extensions,private
as $$
declare v_event public.events; v_path text; v_order int := 0;
begin
  if auth.uid() is distinct from p_creator_id then raise exception 'FORBIDDEN'; end if;
  if p_longitude not between -180 and 180 or p_latitude not between -90 and 90 then raise exception 'LOCATION_INVALID'; end if;
  if p_end_at is not null and p_end_at <= p_start_at then raise exception 'EVENT_TIME_INVALID'; end if;
  if cardinality(p_image_paths) > 1 then raise exception 'VALIDATION_ERROR'; end if;

  foreach v_path in array coalesce(p_image_paths, '{}'::text[]) loop
    if not private.user_owns_event_image(p_creator_id, v_path) then raise exception 'FORBIDDEN'; end if;
  end loop;

  insert into events(creator_id,title,description,category,location,address_label,start_at,end_at)
  values(p_creator_id,btrim(p_title),btrim(p_description),p_category,ST_SetSRID(ST_MakePoint(p_longitude,p_latitude),4326)::geography,p_address_label,p_start_at,p_end_at)
  returning * into v_event;

  foreach v_path in array coalesce(p_image_paths, '{}'::text[]) loop
    insert into event_images(event_id,storage_path,sort_order) values(v_event.id,v_path,v_order);
    v_order := v_order + 1;
  end loop;

  return jsonb_build_object(
    'id',v_event.id,'creatorId',v_event.creator_id,'title',v_event.title,'description',v_event.description,
    'category',v_event.category,'status','active',
    'location',jsonb_build_object('longitude',p_longitude,'latitude',p_latitude),
    'addressLabel',v_event.address_label,'startAt',v_event.start_at,'endAt',v_event.end_at,
    'imagePaths',to_jsonb(coalesce(p_image_paths, '{}'::text[]))
  );
end $$;

create or replace function public.update_event(p_actor_id uuid,p_event_id uuid,p_patch jsonb)
returns jsonb
language plpgsql
security definer
set search_path=public,extensions,private
as $$
declare v_event events; v_new_start timestamptz; v_new_end timestamptz; v_path text;
begin
  select * into v_event from events where id=p_event_id for update;
  if not found then raise exception 'EVENT_NOT_FOUND'; end if;
  if auth.uid() is distinct from p_actor_id or v_event.creator_id<>p_actor_id then raise exception 'FORBIDDEN'; end if;
  if v_event.deleted_at is not null or v_event.status<>'active' or (v_event.end_at is not null and v_event.end_at<=now()) then raise exception 'EVENT_NOT_ACTIVE'; end if;

  v_new_start := case when p_patch?'startAt' then (p_patch->>'startAt')::timestamptz else v_event.start_at end;
  v_new_end := case when p_patch?'endAt' then (p_patch->>'endAt')::timestamptz else v_event.end_at end;
  if v_new_end is not null and v_new_end <= v_new_start then raise exception 'EVENT_TIME_INVALID'; end if;

  if p_patch?'imagePaths' then
    if jsonb_array_length(p_patch->'imagePaths') > 1 then raise exception 'VALIDATION_ERROR'; end if;
    for v_path in select value from jsonb_array_elements_text(p_patch->'imagePaths') loop
      if not private.user_owns_event_image(p_actor_id, v_path) then raise exception 'FORBIDDEN'; end if;
    end loop;
  end if;

  update events set
    title=coalesce(p_patch->>'title',title),description=coalesce(p_patch->>'description',description),
    category=coalesce((p_patch->>'category')::event_category,category),
    address_label=case when p_patch?'addressLabel' then p_patch->>'addressLabel' else address_label end,
    start_at=v_new_start,end_at=v_new_end,
    location=case when p_patch?'location' then ST_SetSRID(ST_MakePoint((p_patch#>>'{location,longitude}')::float8,(p_patch#>>'{location,latitude}')::float8),4326)::geography else location end
  where id=p_event_id returning * into v_event;

  if p_patch?'imagePaths' then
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

create or replace function public.get_event_detail(p_event_id uuid,p_viewer_id uuid default null)
returns table(data jsonb)
language sql
stable
security invoker
set search_path=public,extensions
as $$
  -- p_viewer_id is retained for Stable v1 RPC compatibility only. Viewer state
  -- and deleted-event access always derive from the authenticated JWT.
  select jsonb_build_object(
    'id',e.id,'creatorId',e.creator_id,'title',e.title,'description',e.description,'category',e.category,
    'effectiveStatus',case when e.deleted_at is not null then 'deleted' when e.status='ended' then 'ended' when e.end_at<=now() then 'expired' else 'active' end,
    'location',jsonb_build_object('longitude',ST_X(e.location::geometry),'latitude',ST_Y(e.location::geometry)),
    'addressLabel',e.address_label,'startAt',e.start_at,'endAt',e.end_at,
    'creator',jsonb_build_object('id',p.id,'username',p.username,'avatarPath',p.avatar_path),
    'images',coalesce((
      select jsonb_agg(jsonb_build_object(
        'id',i.id,'storagePath',i.storage_path,'sortOrder',i.sort_order,'altText',i.alt_text,'width',i.width,'height',i.height
      ) order by i.sort_order, i.id)
      from event_images i where i.event_id=e.id
    ),'[]'::jsonb),
    'likeCount',(select count(*) from event_likes l where l.event_id=e.id),
    'commentCount',(select count(*) from comments c where c.event_id=e.id and c.deleted_at is null),
    'viewerLiked',exists(select 1 from event_likes l where l.event_id=e.id and l.user_id=(select auth.uid())),
    'viewerIsFollowing',exists(select 1 from follows f where f.follower_id=(select auth.uid()) and f.following_id=e.creator_id)
  )
  from events e
  join profiles p on p.id=e.creator_id
  where e.id=p_event_id and (e.deleted_at is null or e.creator_id=(select auth.uid()))
$$;

revoke execute on function public.create_event(uuid,text,text,event_category,double precision,double precision,text,timestamptz,timestamptz,text[]) from public,anon;
revoke execute on function public.update_event(uuid,uuid,jsonb) from public,anon;
grant execute on function public.create_event(uuid,text,text,event_category,double precision,double precision,text,timestamptz,timestamptz,text[]) to authenticated;
grant execute on function public.update_event(uuid,uuid,jsonb) to authenticated;
