-- Scope editable food guides to pets so all pet owners share the same guide.

alter table public.food_guide
  add column if not exists pet_id uuid;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'food_guide_pet_id_fkey'
      and conrelid = 'public.food_guide'::regclass
  ) then
    alter table public.food_guide
      add constraint food_guide_pet_id_fkey
      foreign key (pet_id) references public.pets(id) on delete cascade;
  end if;
end $$;

-- Preserve legacy per-user guides by attaching them to each user's first pet.
insert into public.pets (name, created_by)
select 'Aamos Loki', legacy_guides.user_id
from (
  select distinct user_id
  from public.food_guide
  where user_id is not null
) legacy_guides
where legacy_guides.user_id is not null
  and not exists (
    select 1
    from public.pets p
    where p.created_by = legacy_guides.user_id
  );

insert into public.pet_members (pet_id, user_id, role, accepted_at)
select p.id, p.created_by, 'owner', now()
from public.pets p
where not exists (
  select 1
  from public.pet_members pm
  where pm.pet_id = p.id
    and pm.user_id = p.created_by
);

update public.food_guide fg
set pet_id = (
  select p.id
  from public.pets p
  where p.created_by = fg.user_id
  order by p.created_at asc
  limit 1
)
where fg.pet_id is null
  and fg.user_id is not null;

do $$
begin
  if exists (select 1 from public.food_guide where pet_id is null) then
    raise exception 'Cannot enforce food_guide.pet_id: some guides are still missing a pet_id.';
  end if;

  alter table public.food_guide
    alter column pet_id set not null;
end $$;

alter table public.food_guide
  drop constraint if exists food_guide_pkey;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'food_guide_pet_id_key'
      and conrelid = 'public.food_guide'::regclass
  ) then
    alter table public.food_guide
      add constraint food_guide_pet_id_key unique (pet_id);
  end if;
end $$;

drop policy if exists "Users can read own food guide" on public.food_guide;
drop policy if exists "Users can upsert own food guide" on public.food_guide;
drop policy if exists "Pet members can read food guide" on public.food_guide;
drop policy if exists "Pet editors can insert food guide" on public.food_guide;
drop policy if exists "Pet editors can update food guide" on public.food_guide;
drop policy if exists "Pet editors can delete food guide" on public.food_guide;

create policy "Pet members can read food guide"
  on public.food_guide
  for select
  using (public.is_pet_member(pet_id));

create policy "Pet editors can insert food guide"
  on public.food_guide
  for insert
  with check (auth.uid() = user_id and public.can_edit_pet_entries(pet_id));

create policy "Pet editors can update food guide"
  on public.food_guide
  for update
  using (public.can_edit_pet_entries(pet_id))
  with check (auth.uid() = user_id and public.can_edit_pet_entries(pet_id));

create policy "Pet editors can delete food guide"
  on public.food_guide
  for delete
  using (public.can_edit_pet_entries(pet_id));

do $$
begin
  if exists (
    select 1
    from pg_publication
    where pubname = 'supabase_realtime'
  ) and not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'food_guide'
  ) then
    alter publication supabase_realtime add table public.food_guide;
  end if;
end $$;

alter table public.food_guide replica identity full;

do $$
begin
  perform pg_notify('pgrst', 'reload schema');
exception
  when undefined_function then
    null;
end $$;
