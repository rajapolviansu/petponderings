-- Ensure the atomic shared-pet creation RPC exists for databases that already
-- applied the first shared-pets migration before this function was added.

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

grant execute on function public.create_pet_with_memberships(uuid, text, uuid, text, text[], timestamptz)
  to authenticated;

-- Refresh PostgREST schema cache so Supabase RPC can find the function.
do $$
begin
  perform pg_notify('pgrst', 'reload schema');
exception
  when undefined_function then
    null;
end $$;
