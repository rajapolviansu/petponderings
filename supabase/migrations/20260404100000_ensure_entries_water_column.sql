-- Ensure `public.entries.water` exists and follows app expectations.
do $$
begin
  if not exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'entries'
      and column_name = 'water'
  ) then
    alter table public.entries add column water numeric default 0 not null;
  else
    alter table public.entries alter column water set default 0;
    update public.entries set water = 0 where water is null;
    alter table public.entries alter column water set not null;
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
