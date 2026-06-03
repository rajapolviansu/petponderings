-- Support up to 3 images per entry via image_paths array.

alter table public.entries
  add column if not exists image_paths text[] not null default '{}';

update public.entries
set image_paths = array[image_path]
where image_path is not null
  and btrim(image_path) <> ''
  and (image_paths is null or image_paths = '{}');

alter table public.entries
  drop constraint if exists entries_image_paths_max_3;

alter table public.entries
  add constraint entries_image_paths_max_3
  check (coalesce(cardinality(image_paths), 0) <= 3);

alter table public.entries
  drop column if exists image_path;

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
    where object_name = any (e.image_paths)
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
    where object_name = any (e.image_paths)
      and public.can_edit_pet_entries(e.pet_id)
  );
$$;
