-- Enable realtime updates for shared pets and their diary entries.

do $$
begin
  if exists (
    select 1
    from pg_publication
    where pubname = 'supabase_realtime'
  ) then
    if not exists (
      select 1
      from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'pets'
    ) then
      alter publication supabase_realtime add table public.pets;
    end if;

    if not exists (
      select 1
      from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'pet_members'
    ) then
      alter publication supabase_realtime add table public.pet_members;
    end if;

    if not exists (
      select 1
      from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'entries'
    ) then
      alter publication supabase_realtime add table public.entries;
    end if;
  end if;
end $$;

alter table public.pets replica identity full;
alter table public.pet_members replica identity full;
alter table public.entries replica identity full;

grant execute on function public.claim_pet_memberships_for_current_user()
  to authenticated;

do $$
begin
  perform pg_notify('pgrst', 'reload schema');
exception
  when undefined_function then
    null;
end $$;
