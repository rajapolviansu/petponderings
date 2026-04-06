-- Store per-user editable food guide text.
create table if not exists public.food_guide (
  user_id uuid primary key references auth.users(id) on delete cascade,
  content text not null default '',
  updated_at timestamptz not null default now()
);

alter table public.food_guide enable row level security;

do $$
begin
  if not exists (
    select 1
    from pg_policies
    where schemaname = 'public'
      and tablename = 'food_guide'
      and policyname = 'Users can read own food guide'
  ) then
    create policy "Users can read own food guide"
      on public.food_guide
      for select
      using (auth.uid() = user_id);
  end if;
end
$$;

do $$
begin
  if not exists (
    select 1
    from pg_policies
    where schemaname = 'public'
      and tablename = 'food_guide'
      and policyname = 'Users can upsert own food guide'
  ) then
    create policy "Users can upsert own food guide"
      on public.food_guide
      for all
      using (auth.uid() = user_id)
      with check (auth.uid() = user_id);
  end if;
end
$$;
