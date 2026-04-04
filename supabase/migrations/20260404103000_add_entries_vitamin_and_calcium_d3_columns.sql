-- Ensure `public.entries.vitaminGiven` and `public.entries.calciumD3Given` exist.
do $$
begin
  if not exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'entries'
      and column_name = 'vitaminGiven'
  ) then
    alter table public.entries add column "vitaminGiven" boolean default false not null;
  else
    alter table public.entries alter column "vitaminGiven" set default false;
    update public.entries set "vitaminGiven" = false where "vitaminGiven" is null;
    alter table public.entries alter column "vitaminGiven" set not null;
  end if;

  if not exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'entries'
      and column_name = 'calciumD3Given'
  ) then
    alter table public.entries add column "calciumD3Given" boolean default false not null;
  else
    alter table public.entries alter column "calciumD3Given" set default false;
    update public.entries set "calciumD3Given" = false where "calciumD3Given" is null;
    alter table public.entries alter column "calciumD3Given" set not null;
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
