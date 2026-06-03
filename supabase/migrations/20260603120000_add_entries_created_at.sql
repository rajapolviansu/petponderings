-- Store when a diary entry was created so the UI can show the time of day.

alter table public.entries
  add column if not exists created_at timestamptz;

update public.entries
set created_at = (date::timestamp at time zone 'UTC')
where created_at is null;

alter table public.entries
  alter column created_at set default now();

alter table public.entries
  alter column created_at set not null;
