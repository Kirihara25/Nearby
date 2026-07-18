-- Stable API comment deletion: authors may delete; other users receive FORBIDDEN.

create or replace function public.delete_comment(
  p_user_id uuid,
  p_comment_id uuid
) returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_author_id uuid;
begin
  if auth.uid() is distinct from p_user_id then
    raise exception 'FORBIDDEN';
  end if;

  select user_id
  into v_author_id
  from public.comments
  where id = p_comment_id;

  if not found then
    raise exception 'COMMENT_NOT_FOUND';
  end if;

  if v_author_id <> p_user_id then
    raise exception 'FORBIDDEN';
  end if;

  update public.comments
  set deleted_at = coalesce(deleted_at, now())
  where id = p_comment_id;
end
$$;

revoke execute on function public.delete_comment(uuid,uuid) from public, anon;
grant execute on function public.delete_comment(uuid,uuid) to authenticated;
