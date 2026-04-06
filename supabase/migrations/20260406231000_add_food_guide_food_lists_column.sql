alter table public.food_guide
  add column if not exists food_lists jsonb not null default '{}'::jsonb;
