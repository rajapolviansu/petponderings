-- Add species column to pets table
alter table public.pets add column if not exists species text not null default 'lizard';

update public.pets
set species = lower(trim(species))
where species is not null;

alter table public.pets add constraint pets_species_allowed check (
  species in ('lizard', 'cat', 'dog', 'parrot', 'snake', 'rat', 'hamster', 'other')
);

-- Drop the old create_pet_with_memberships overload before recreating the new signature.
drop function if exists public.create_pet_with_memberships(uuid, text, uuid, text, text[], timestamptz);

-- Update create_pet_with_memberships RPC to include species
create or replace function public.create_pet_with_memberships(
  pet_id uuid,
  name text,
  species text,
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
  normalized_species text := lower(trim(create_pet_with_memberships.species));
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

  if create_pet_with_memberships.species is null or length(trim(create_pet_with_memberships.species)) = 0 then
    raise exception 'Pet species is required.';
  end if;

  if normalized_species not in ('lizard', 'cat', 'dog', 'parrot', 'snake', 'rat', 'hamster', 'other') then
    raise exception 'Invalid pet species. Allowed values are lizard, cat, dog, parrot, snake, rat, hamster, other.';
  end if;

  insert into public.pets (id, name, species, created_by)
  values (
    create_pet_with_memberships.pet_id,
    trim(create_pet_with_memberships.name),
    normalized_species,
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
