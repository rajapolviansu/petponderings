-- Add shared pets and scope diary entries by pet membership.

create extension if not exists pgcrypto;

create table if not exists public.pets (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint pets_name_not_blank check (length(trim(name)) > 0)
);

create table if not exists public.pet_members (
  id uuid primary key default gen_random_uuid(),
  pet_id uuid not null references public.pets(id) on delete cascade,
  user_id uuid references auth.users(id) on delete cascade,
  email text,
  role text not null default 'owner',
  accepted_at timestamptz,
  created_at timestamptz not null default now(),
  constraint pet_members_role_check check (role in ('owner', 'editor', 'viewer')),
  constraint pet_members_has_user_or_email check (user_id is not null or length(trim(coalesce(email, ''))) > 0)
);

create unique index if not exists pet_members_pet_user_unique
  on public.pet_members (pet_id, user_id)
  where user_id is not null;

create unique index if not exists pet_members_pet_email_unique
  on public.pet_members (pet_id, lower(email))
  where email is not null;

create index if not exists pet_members_user_id_idx on public.pet_members (user_id);
create index if not exists pet_members_pet_id_idx on public.pet_members (pet_id);

alter table public.pets enable row level security;
alter table public.pet_members enable row level security;

create or replace function public.is_pet_creator(target_pet_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.pets p
    where p.id = target_pet_id
      and p.created_by = auth.uid()
  );
$$;

create or replace function public.is_pet_member(target_pet_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.pet_members pm
    where pm.pet_id = target_pet_id
      and pm.user_id = auth.uid()
      and pm.accepted_at is not null
  );
$$;

create or replace function public.can_edit_pet_entries(target_pet_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.pet_members pm
    where pm.pet_id = target_pet_id
      and pm.user_id = auth.uid()
      and pm.accepted_at is not null
      and pm.role in ('owner', 'editor')
  );
$$;

create or replace function public.can_manage_pet_members(target_pet_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.pet_members pm
    where pm.pet_id = target_pet_id
      and pm.user_id = auth.uid()
      and pm.accepted_at is not null
      and pm.role = 'owner'
  );
$$;

create or replace function public.pet_has_accepted_owner_after_member_change(
  target_pet_id uuid,
  changed_member_id uuid,
  changed_role text,
  changed_accepted_at timestamptz
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select (
    changed_role = 'owner'
    and changed_accepted_at is not null
  ) or exists (
    select 1
    from public.pet_members pm
    where pm.pet_id = target_pet_id
      and pm.id <> changed_member_id
      and pm.role = 'owner'
      and pm.accepted_at is not null
  );
$$;


create or replace function public.claim_pet_memberships_for_current_user()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  current_email text := lower(coalesce(auth.jwt() ->> 'email', ''));
begin
  if auth.uid() is null or current_email = '' then
    return;
  end if;

  delete from public.pet_members pm
  where pm.user_id is null
    and pm.email is not null
    and lower(pm.email) = current_email
    and exists (
      select 1
      from public.pet_members pm2
      where pm2.pet_id = pm.pet_id
        and pm2.user_id = auth.uid()
    );

  update public.pet_members pm
  set user_id = auth.uid(),
      accepted_at = coalesce(pm.accepted_at, now())
  where pm.user_id is null
    and pm.email is not null
    and lower(pm.email) = current_email;
end;
$$;

create or replace function public.create_pet_with_memberships(
  pet_id uuid,
  name text,
  user_id uuid,
  owner_email text,
  member_emails text[] default '{}'::text[],
  accepted_at timestamptz default now()
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  normalized_owner_email text := nullif(lower(trim(coalesce(create_pet_with_memberships.owner_email, ''))), '');
begin
  if auth.uid() is null or auth.uid() <> create_pet_with_memberships.user_id then
    raise exception 'Cannot create a pet for another user.';
  end if;

  if create_pet_with_memberships.pet_id is null then
    raise exception 'pet_id is required.';
  end if;

  if length(trim(coalesce(create_pet_with_memberships.name, ''))) = 0 then
    raise exception 'Pet name is required.';
  end if;

  insert into public.pets (id, name, created_by)
  values (
    create_pet_with_memberships.pet_id,
    trim(create_pet_with_memberships.name),
    create_pet_with_memberships.user_id
  );

  insert into public.pet_members (pet_id, user_id, email, role, accepted_at)
  values (
    create_pet_with_memberships.pet_id,
    create_pet_with_memberships.user_id,
    normalized_owner_email,
    'owner',
    coalesce(create_pet_with_memberships.accepted_at, now())
  );

  insert into public.pet_members (pet_id, email, role)
  select create_pet_with_memberships.pet_id, invited.email, 'owner'
  from (
    select distinct lower(trim(invited_email)) as email
    from unnest(coalesce(create_pet_with_memberships.member_emails, '{}'::text[])) as invited_email
  ) invited
  where invited.email <> ''
    and (normalized_owner_email is null or invited.email <> normalized_owner_email);
end;
$$;


do $$
begin
  if not exists (
    select 1
    from information_schema.columns
    where table_schema = 'public'
      and table_name = 'entries'
      and column_name = 'pet_id'
  ) then
    alter table public.entries add column pet_id uuid references public.pets(id) on delete cascade;
  end if;
end $$;

-- Backfill one default pet per existing entry owner and attach their legacy rows to it.
insert into public.pets (name, created_by)
select 'Aamos Loki', distinct_users.user_id
from (
  select distinct user_id
  from public.entries
  where user_id is not null
) distinct_users
where not exists (
  select 1
  from public.pets p
  where p.created_by = distinct_users.user_id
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

update public.entries e
set pet_id = (
  select p.id
  from public.pets p
  where p.created_by = e.user_id
  order by p.created_at asc
  limit 1
)
where e.pet_id is null
  and e.user_id is not null;

do $$
begin
  if exists (select 1 from public.entries where pet_id is null) then
    raise exception 'Cannot enforce entries.pet_id: some entries are still missing a pet_id.';
  end if;

  alter table public.entries alter column pet_id set not null;
end $$;

create index if not exists entries_pet_id_date_idx on public.entries (pet_id, date desc);

create or replace function public.can_read_entry_image(object_name text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.entries e
    where e.image_path = object_name
      and public.is_pet_member(e.pet_id)
  );
$$;

create or replace function public.can_edit_entry_image(object_name text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.entries e
    where e.image_path = object_name
      and public.can_edit_pet_entries(e.pet_id)
  );
$$;

create or replace function public.prevent_entry_creator_change()
returns trigger
language plpgsql
as $$
begin
  if old.user_id is distinct from new.user_id then
    raise exception 'entries.user_id cannot be changed';
  end if;

  if old.pet_id is distinct from new.pet_id then
    raise exception 'entries.pet_id cannot be changed';
  end if;

  return new;
end;
$$;

drop trigger if exists prevent_entry_creator_change on public.entries;
create trigger prevent_entry_creator_change
  before update on public.entries
  for each row
  execute function public.prevent_entry_creator_change();

drop policy if exists "Users can read own entries" on public.entries;
drop policy if exists "Users can insert own entries" on public.entries;
drop policy if exists "Users can update own entries" on public.entries;
drop policy if exists "Users can delete own entries" on public.entries;

create policy "Pet members can read entries"
  on public.entries
  for select
  using (public.is_pet_member(pet_id));

create policy "Pet editors can insert entries"
  on public.entries
  for insert
  with check (auth.uid() = user_id and public.can_edit_pet_entries(pet_id));

create policy "Pet editors can update entries"
  on public.entries
  for update
  using (public.can_edit_pet_entries(pet_id))
  with check (public.can_edit_pet_entries(pet_id));

create policy "Pet editors can delete entries"
  on public.entries
  for delete
  using (public.can_edit_pet_entries(pet_id));

drop policy if exists "Pet members can read pets" on public.pets;
drop policy if exists "Users can create pets" on public.pets;
drop policy if exists "Pet owners can update pets" on public.pets;
drop policy if exists "Pet owners can delete pets" on public.pets;

create policy "Pet members can read pets"
  on public.pets
  for select
  using (public.is_pet_member(id));

create policy "Users can create pets"
  on public.pets
  for insert
  with check (auth.uid() = created_by);

create policy "Pet owners can update pets"
  on public.pets
  for update
  using (public.can_manage_pet_members(id))
  with check (public.can_manage_pet_members(id));

create policy "Pet owners can delete pets"
  on public.pets
  for delete
  using (public.can_manage_pet_members(id));

drop policy if exists "Pet members can read pet members" on public.pet_members;
drop policy if exists "Pet owners can invite pet members" on public.pet_members;
drop policy if exists "Pet owners can update pet members" on public.pet_members;
drop policy if exists "Pet owners can delete pet members" on public.pet_members;

create policy "Pet members can read pet members"
  on public.pet_members
  for select
  using (public.is_pet_member(pet_id));

create policy "Pet owners can invite pet members"
  on public.pet_members
  for insert
  with check (
    public.can_manage_pet_members(pet_id)
    or (
      role = 'owner'
      and user_id = auth.uid()
      and accepted_at is not null
      and public.is_pet_creator(pet_id)
    )
  );

create policy "Pet owners can update pet members"
  on public.pet_members
  for update
  using (public.can_manage_pet_members(pet_id))
  with check (
    public.can_manage_pet_members(pet_id)
    and public.pet_has_accepted_owner_after_member_change(pet_id, id, role, accepted_at)
  );

create policy "Pet owners can delete pet members"
  on public.pet_members
  for delete
  using (
    public.can_manage_pet_members(pet_id)
    and public.pet_has_accepted_owner_after_member_change(pet_id, id, null, null)
  );

do $$
begin
  if exists (
    select 1
    from information_schema.tables
    where table_schema = 'storage'
      and table_name = 'objects'
  ) then
    drop policy if exists "Pet members can read entry images" on storage.objects;
    drop policy if exists "Pet editors can upload entry images" on storage.objects;
    drop policy if exists "Pet editors can update entry images" on storage.objects;
    drop policy if exists "Pet editors can delete entry images" on storage.objects;

    create policy "Pet members can read entry images"
      on storage.objects
      for select
      using (
        bucket_id = 'entry_images'
        and (
          (
            ((storage.foldername(name))[1]) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
            and public.is_pet_member(((storage.foldername(name))[1])::uuid)
          )
          or public.can_read_entry_image(name)
        )
      );

    create policy "Pet editors can upload entry images"
      on storage.objects
      for insert
      with check (
        bucket_id = 'entry_images'
        and (
          (
            ((storage.foldername(name))[1]) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
            and public.can_edit_pet_entries(((storage.foldername(name))[1])::uuid)
          )
          or public.can_edit_entry_image(name)
        )
      );

    create policy "Pet editors can update entry images"
      on storage.objects
      for update
      using (
        bucket_id = 'entry_images'
        and (
          (
            ((storage.foldername(name))[1]) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
            and public.can_edit_pet_entries(((storage.foldername(name))[1])::uuid)
          )
          or public.can_edit_entry_image(name)
        )
      )
      with check (
        bucket_id = 'entry_images'
        and (
          (
            ((storage.foldername(name))[1]) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
            and public.can_edit_pet_entries(((storage.foldername(name))[1])::uuid)
          )
          or public.can_edit_entry_image(name)
        )
      );

    create policy "Pet editors can delete entry images"
      on storage.objects
      for delete
      using (
        bucket_id = 'entry_images'
        and (
          (
            ((storage.foldername(name))[1]) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
            and public.can_edit_pet_entries(((storage.foldername(name))[1])::uuid)
          )
          or public.can_edit_entry_image(name)
        )
      );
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
