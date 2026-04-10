-- Isolate diary entries per authenticated user.
-- Adds owner column, enables RLS and creates user-scoped policies.

do $$
declare
  single_user_id uuid;
  null_user_id_count bigint;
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
    raise exception
      'Migration aborted: % rows in public.entries still have NULL user_id. Map legacy rows before enabling RLS.',
      null_user_id_count;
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
