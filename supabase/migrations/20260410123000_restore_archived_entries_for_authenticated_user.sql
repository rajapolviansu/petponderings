-- Restore archived legacy entries to the currently authenticated user.
-- This allows safe one-time recovery after isolate_entries_per_user migration
-- moved NULL-user rows into entries_legacy_unowned.

create or replace function public.restore_archived_entries_for_authenticated_user()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  moved_count integer;
  current_user_id uuid := auth.uid();
  auth_user_count integer;
  sole_auth_user_id uuid;
begin
  if current_user_id is null then
    raise exception 'Not authenticated';
  end if;

  if to_regclass('public.entries_legacy_unowned') is null then
    return 0;
  end if;

  -- Safety guard:
  -- there is no deterministic owner mapping for archived legacy rows.
  -- only restore automatically when there is exactly one auth user and
  -- the caller is that user.
  select count(*), max(id)
  into auth_user_count, sole_auth_user_id
  from auth.users;

  if auth_user_count <> 1 or sole_auth_user_id is distinct from current_user_id then
    return 0;
  end if;

  with moved_rows as (
    insert into public.entries (
      id,
      user_id,
      date,
      food,
      water,
      weight,
      length,
      mood,
      notes,
      image_path,
      "hasPooped",
      "isShedding",
      "calciumGiven",
      "vitaminGiven",
      "calciumD3Given",
      is_brumating
    )
    select
      e.id,
      current_user_id,
      e.date,
      e.food,
      e.water,
      e.weight,
      e.length,
      e.mood,
      e.notes,
      e.image_path,
      e."hasPooped",
      e."isShedding",
      e."calciumGiven",
      e."vitaminGiven",
      e."calciumD3Given",
      e.is_brumating
    from public.entries_legacy_unowned e
    order by e.date desc nulls last
    on conflict (id) do nothing
    returning id
  ),
  deleted_rows as (
    delete from public.entries_legacy_unowned legacy
    using moved_rows
    where legacy.id = moved_rows.id
    returning legacy.id
  )
  select count(*) into moved_count from deleted_rows;

  return coalesce(moved_count, 0);
end
$$;

revoke all on function public.restore_archived_entries_for_authenticated_user() from public;
grant execute on function public.restore_archived_entries_for_authenticated_user() to authenticated;
