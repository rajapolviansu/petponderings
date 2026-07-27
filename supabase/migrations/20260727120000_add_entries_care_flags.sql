-- Ensure `public.entries.care_flags` exists for species-specific care categories
-- (e.g. dog/cat/parrot/rodent tasks) that don't warrant a dedicated column each.
do $$
begin
  if not exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'entries'
      and column_name = 'care_flags'
  ) then
    alter table public.entries add column care_flags jsonb default '{}'::jsonb not null;
  else
    alter table public.entries alter column care_flags set default '{}'::jsonb;
    update public.entries set care_flags = '{}'::jsonb where care_flags is null;
    alter table public.entries alter column care_flags set not null;
  end if;
end $$;

-- Refresh PostgREST schema cache when available.
do $$
begin
  perform pg_notify('pgrst', 'reload schema');
exception
  when undefined_function then
    null;
end $$;
