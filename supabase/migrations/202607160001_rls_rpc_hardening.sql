-- Harden exposed-table RLS, column privileges, and RPC execution grants.

revoke create on schema public from public, anon, authenticated;
alter default privileges in schema public revoke execute on functions from public;

-- Policies should target only the roles that actually use them.
alter policy profiles_read on public.profiles to anon, authenticated;
alter policy profiles_self on public.profiles to authenticated;
alter policy events_read on public.events to anon, authenticated;
alter policy events_insert on public.events to authenticated;
alter policy events_owner_update on public.events to authenticated;
alter policy images_read on public.event_images to anon, authenticated;
alter policy images_owner_all on public.event_images to authenticated;
alter policy comments_insert on public.comments to authenticated;
alter policy comments_owner_update on public.comments to authenticated;
alter policy likes_read on public.event_likes to anon, authenticated;
alter policy likes_self_insert on public.event_likes to authenticated;
alter policy likes_self_delete on public.event_likes to authenticated;
alter policy bookmarks_self_read on public.event_bookmarks to authenticated;
alter policy bookmarks_self_insert on public.event_bookmarks to authenticated;
alter policy bookmarks_self_delete on public.event_bookmarks to authenticated;
alter policy follows_read on public.follows to anon, authenticated;
alter policy follows_self_insert on public.follows to authenticated;
alter policy follows_self_delete on public.follows to authenticated;

-- A comment is readable only while both it and its parent event are not
-- soft-deleted. There is deliberately no owner exception.
drop policy comments_read on public.comments;
create policy comments_read
on public.comments
for select
to anon, authenticated
using (
  deleted_at is null
  and exists (
    select 1
    from public.events e
    where e.id = comments.event_id
      and e.deleted_at is null
  )
);

-- Direct comment creation must obey the same event lifecycle rule as the RPC.
drop policy comments_insert on public.comments;
create policy comments_insert
on public.comments
for insert
to authenticated
with check (
  user_id = (select auth.uid())
  and exists (
    select 1
    from public.events e
    where e.id = comments.event_id
      and e.deleted_at is null
      and e.status = 'active'
      and (e.end_at is null or e.end_at > now())
  )
);

-- Notifications are recipient-private. RLS chooses the row; column grants
-- below ensure the recipient can change only read_at, never business context.
drop policy notifications_self_read on public.notifications;
create policy notifications_self_read
on public.notifications
for select
to authenticated
using (recipient_id = (select auth.uid()));

drop policy notifications_self_update on public.notifications;
create policy notifications_self_update
on public.notifications
for update
to authenticated
using (recipient_id = (select auth.uid()))
with check (
  recipient_id = (select auth.uid())
  and read_at is not null
);

-- Replace Supabase's broad default table grants with an explicit allowlist.
-- Public clients read public social data. Event/image/comment mutations are
-- RPC-only; private bookmarks and notifications are authenticated-only.
revoke all privileges on all tables in schema public from anon, authenticated;

grant select on table
  public.profiles,
  public.events,
  public.event_images,
  public.comments,
  public.event_likes,
  public.follows
to anon, authenticated;

grant select, insert, delete on table public.event_bookmarks to authenticated;
grant insert, delete on table public.event_likes to authenticated;
grant insert, delete on table public.follows to authenticated;
grant select on table public.notifications to authenticated;
grant update (read_at) on table public.notifications to authenticated;

-- Profiles expose only user-editable presentation fields to direct updates.
grant update (username, display_name, avatar_path, bio) on table public.profiles to authenticated;

-- Security-definer is required after direct event/comment writes are revoked.
-- Each function verifies auth.uid(), ownership, and lifecycle before mutation.
alter function public.create_event(uuid,text,text,public.event_category,double precision,double precision,text,timestamptz,timestamptz,text[]) security definer;
alter function public.update_event(uuid,uuid,jsonb) security definer;
alter function public.delete_event(uuid,uuid) security definer;
alter function public.end_event(uuid,uuid) security definer;

create or replace function public.delete_comment(
  p_user_id uuid,
  p_comment_id uuid
) returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is distinct from p_user_id then
    raise exception 'FORBIDDEN';
  end if;

  update public.comments
  set deleted_at = coalesce(deleted_at, now())
  where id = p_comment_id
    and user_id = p_user_id;

  if not found then
    raise exception 'COMMENT_NOT_FOUND';
  end if;
end
$$;

-- p_viewer_id remains in the signature for API compatibility, but it is not
-- trusted. Viewer-specific data and deleted-event access derive from auth.uid().
create or replace function public.get_event_detail(
  p_event_id uuid,
  p_viewer_id uuid default null
) returns table(data jsonb)
language sql
stable
security invoker
set search_path = public, extensions
as $$
  select jsonb_build_object(
    'id', e.id,
    'creatorId', e.creator_id,
    'title', e.title,
    'description', e.description,
    'category', e.category,
    'effectiveStatus', case
      when e.deleted_at is not null then 'deleted'
      when e.status = 'ended' then 'ended'
      when e.end_at <= now() then 'expired'
      else 'active'
    end,
    'location', jsonb_build_object(
      'longitude', ST_X(e.location::geometry),
      'latitude', ST_Y(e.location::geometry)
    ),
    'addressLabel', e.address_label,
    'startAt', e.start_at,
    'endAt', e.end_at,
    'likeCount', (select count(*) from public.event_likes l where l.event_id = e.id),
    'commentCount', (
      select count(*)
      from public.comments c
      where c.event_id = e.id and c.deleted_at is null
    ),
    'viewerLiked', exists (
      select 1
      from public.event_likes l
      where l.event_id = e.id and l.user_id = (select auth.uid())
    )
  )
  from public.events e
  where e.id = p_event_id
    and (e.deleted_at is null or e.creator_id = (select auth.uid()))
$$;

-- Remove PostgreSQL's default PUBLIC execute privilege, then grant an explicit
-- allowlist. Anonymous users receive read-only spatial/detail RPCs.
revoke execute on all functions in schema public from public, anon, authenticated;

grant execute on function public.nearby_events(double precision,double precision,double precision,public.event_category[],integer) to anon, authenticated;
grant execute on function public.events_in_bbox(double precision,double precision,double precision,double precision,public.event_category[],text,integer) to anon, authenticated;
grant execute on function public.get_event_detail(uuid,uuid) to anon, authenticated;

grant execute on function public.create_event(uuid,text,text,public.event_category,double precision,double precision,text,timestamptz,timestamptz,text[]) to authenticated;
grant execute on function public.update_event(uuid,uuid,jsonb) to authenticated;
grant execute on function public.delete_event(uuid,uuid) to authenticated;
grant execute on function public.end_event(uuid,uuid) to authenticated;
grant execute on function public.create_comment(uuid,uuid,text) to authenticated;
grant execute on function public.delete_comment(uuid,uuid) to authenticated;
grant execute on function public.like_event(uuid,uuid) to authenticated;
grant execute on function public.follow_user(uuid,uuid) to authenticated;
