-- Ensure `public.entries.medicationGiven`, `medicationName` and `medicationDosage` exist.
do $$
begin
  if not exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'entries'
      and column_name = 'medicationGiven'
  ) then
    alter table public.entries add column "medicationGiven" boolean default false not null;
  else
    alter table public.entries alter column "medicationGiven" set default false;
    update public.entries set "medicationGiven" = false where "medicationGiven" is null;
    alter table public.entries alter column "medicationGiven" set not null;
  end if;

  if not exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'entries'
      and column_name = 'medicationName'
  ) then
    alter table public.entries add column "medicationName" text;
  end if;

  if not exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'entries'
      and column_name = 'medicationDosage'
  ) then
    alter table public.entries add column "medicationDosage" text;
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
