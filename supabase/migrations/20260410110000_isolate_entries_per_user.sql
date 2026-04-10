-- Isolate diary entries per authenticated user.
-- Adds owner column, enables RLS and creates user-scoped policies.

do $$
declare
  single_user_id uuid;
  null_user_id_count bigint;
  moved_legacy_rows_count bigint;
begin
  if not exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'entries'
      and column_name = 'user_id'
  ) then
    alter table public.entries add column user_id uuid references auth.users(id) on delete cascade;
  end if;

  -- Ensure new rows automatically belong to the logged-in user.
  alter table public.entries alter column user_id set default auth.uid();

  -- Backfill legacy rows only when there is exactly one auth user.
  -- In multi-user environments, legacy null user_id rows must be mapped manually.
  if exists (select 1 from public.entries where user_id is null) then
    select id into single_user_id from auth.users limit 1;
    if single_user_id is not null
      and (select count(*) from auth.users) = 1 then
      update public.entries
      set user_id = single_user_id
      where user_id is null;
    end if;
  end if;

  select count(*)
  into null_user_id_count
  from public.entries
  where user_id is null;

  if null_user_id_count > 0 then
    -- Keep migration progressing safely without leaking data between users:
    -- preserve unmapped legacy rows in an archive table, then remove them
    -- from the user-scoped table before enabling NOT NULL + RLS.
    if not exists (
      select 1
      from information_schema.tables
      where table_schema = 'public'
        and table_name = 'entries_legacy_unowned'
    ) then
      create table public.entries_legacy_unowned (like public.entries including all);
    end if;

    if not exists (
      select 1
      from information_schema.columns
      where table_schema = 'public'
        and table_name = 'entries_legacy_unowned'
        and column_name = 'archived_at'
    ) then
      alter table public.entries_legacy_unowned
      add column archived_at timestamptz not null default now();
    end if;

    if not exists (
      select 1
      from information_schema.columns
      where table_schema = 'public'
        and table_name = 'entries_legacy_unowned'
        and column_name = 'archive_reason'
    ) then
      alter table public.entries_legacy_unowned
      add column archive_reason text;
    end if;

    insert into public.entries_legacy_unowned
    select e.*, now(), 'unmapped NULL user_id during isolate_entries_per_user migration'
    from public.entries e
    where e.user_id is null;

    get diagnostics moved_legacy_rows_count = row_count;

    delete from public.entries
    where user_id is null;

    select count(*)
    into null_user_id_count
    from public.entries
    where user_id is null;

    if null_user_id_count > 0 then
      raise exception
        'Migration aborted: % rows in public.entries still have NULL user_id after archiving.',
        null_user_id_count;
    end if;

    raise notice
      'Moved % legacy rows with NULL user_id into public.entries_legacy_unowned before enabling RLS.',
      moved_legacy_rows_count;
  end if;

  alter table public.entries alter column user_id set not null;
end $$;

alter table public.entries enable row level security;

do $$
begin
  if not exists (
    select 1
    from pg_policies
    where schemaname = 'public'
      and tablename = 'entries'
      and policyname = 'Users can read own entries'
  ) then
    create policy "Users can read own entries"
      on public.entries
      for select
      using (auth.uid() = user_id);
  end if;
end
$$;

do $$
begin
  if not exists (
    select 1
    from pg_policies
    where schemaname = 'public'
      and tablename = 'entries'
      and policyname = 'Users can insert own entries'
  ) then
    create policy "Users can insert own entries"
      on public.entries
      for insert
      with check (auth.uid() = user_id);
  end if;
end
$$;

do $$
begin
  if not exists (
    select 1
    from pg_policies
    where schemaname = 'public'
      and tablename = 'entries'
      and policyname = 'Users can update own entries'
  ) then
    create policy "Users can update own entries"
      on public.entries
      for update
      using (auth.uid() = user_id)
      with check (auth.uid() = user_id);
  end if;
end
$$;

do $$
begin
  if not exists (
    select 1
    from pg_policies
    where schemaname = 'public'
      and tablename = 'entries'
      and policyname = 'Users can delete own entries'
  ) then
    create policy "Users can delete own entries"
      on public.entries
      for delete
      using (auth.uid() = user_id);
  end if;
end
$$;

-- Refresh PostgREST schema cache when available.
do $$
begin
  perform pg_notify('pgrst', 'reload schema');
exception
  when undefined_function then
    null;
end $$;
