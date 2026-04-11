-- Allow selected users to view, edit and delete all diary entries.
-- Other users keep owner-scoped access.

do $$
begin
  if exists (
    select 1
    from pg_policies
    where schemaname = 'public'
      and tablename = 'entries'
      and policyname = 'Users can read own entries'
  ) then
    alter policy "Users can read own entries"
      on public.entries
      using (
        auth.uid() = user_id
        or auth.uid() in (
          '80dd8c3b-af93-4c7a-bd09-9b58112a25a3'::uuid,
          '9a7e03b6-ed9c-4157-9068-47286763f796'::uuid
        )
      );
  end if;
end
$$;

do $$
begin
  if exists (
    select 1
    from pg_policies
    where schemaname = 'public'
      and tablename = 'entries'
      and policyname = 'Users can update own entries'
  ) then
    alter policy "Users can update own entries"
      on public.entries
      using (
        auth.uid() = user_id
        or auth.uid() in (
          '80dd8c3b-af93-4c7a-bd09-9b58112a25a3'::uuid,
          '9a7e03b6-ed9c-4157-9068-47286763f796'::uuid
        )
      )
      with check (
        auth.uid() = user_id
        or auth.uid() in (
          '80dd8c3b-af93-4c7a-bd09-9b58112a25a3'::uuid,
          '9a7e03b6-ed9c-4157-9068-47286763f796'::uuid
        )
      );
  end if;
end
$$;

do $$
begin
  if exists (
    select 1
    from pg_policies
    where schemaname = 'public'
      and tablename = 'entries'
      and policyname = 'Users can delete own entries'
  ) then
    alter policy "Users can delete own entries"
      on public.entries
      using (
        auth.uid() = user_id
        or auth.uid() in (
          '80dd8c3b-af93-4c7a-bd09-9b58112a25a3'::uuid,
          '9a7e03b6-ed9c-4157-9068-47286763f796'::uuid
        )
      );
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
