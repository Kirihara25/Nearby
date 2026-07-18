-- Stable API v1.0.1: validate partial event updates against persisted times
-- and surface a deterministic EVENT_TIME_INVALID error to the API layer.
create or replace function public.update_event(
  p_actor_id uuid,
  p_event_id uuid,
  p_patch jsonb
) returns jsonb
language plpgsql
security invoker
set search_path=public,extensions
as $$
declare
  v_event events;
  v_new_start timestamptz;
  v_new_end timestamptz;
begin
  select * into v_event from events where id=p_event_id for update;
  if not found then raise exception 'EVENT_NOT_FOUND'; end if;
  if auth.uid() is distinct from p_actor_id or v_event.creator_id<>p_actor_id then raise exception 'FORBIDDEN'; end if;
  if v_event.deleted_at is not null or v_event.status<>'active' or (v_event.end_at is not null and v_event.end_at<=now()) then
    raise exception 'EVENT_NOT_ACTIVE';
  end if;

  v_new_start := case when p_patch?'startAt' then (p_patch->>'startAt')::timestamptz else v_event.start_at end;
  v_new_end := case when p_patch?'endAt' then (p_patch->>'endAt')::timestamptz else v_event.end_at end;
  if v_new_end is not null and v_new_end <= v_new_start then raise exception 'EVENT_TIME_INVALID'; end if;

  update events set
    title=coalesce(p_patch->>'title',title),
    description=coalesce(p_patch->>'description',description),
    category=coalesce((p_patch->>'category')::event_category,category),
    address_label=case when p_patch?'addressLabel' then p_patch->>'addressLabel' else address_label end,
    start_at=v_new_start,
    end_at=v_new_end,
    location=case when p_patch?'location'
      then ST_SetSRID(ST_MakePoint((p_patch#>>'{location,longitude}')::float8,(p_patch#>>'{location,latitude}')::float8),4326)::geography
      else location end
  where id=p_event_id
  returning * into v_event;

  if p_patch?'imagePaths' then
    if jsonb_array_length(p_patch->'imagePaths') > 1 then raise exception 'VALIDATION_ERROR'; end if;
    delete from event_images where event_id=p_event_id;
    insert into event_images(event_id,storage_path,sort_order)
      select p_event_id,value,(ordinality-1)::smallint
      from jsonb_array_elements_text(p_patch->'imagePaths') with ordinality;
  end if;

  return jsonb_build_object(
    'id',v_event.id,'creatorId',v_event.creator_id,'title',v_event.title,'description',v_event.description,
    'category',v_event.category,'status',v_event.status,
    'location',jsonb_build_object('longitude',ST_X(v_event.location::geometry),'latitude',ST_Y(v_event.location::geometry)),
    'addressLabel',v_event.address_label,'startAt',v_event.start_at,'endAt',v_event.end_at,
    'imagePaths',(select coalesce(jsonb_agg(storage_path order by sort_order),'[]'::jsonb) from event_images where event_id=v_event.id)
  );
end $$;

revoke execute on function public.update_event(uuid,uuid,jsonb) from public,anon;
grant execute on function public.update_event(uuid,uuid,jsonb) to authenticated;
