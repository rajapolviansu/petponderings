-- Base diary entries table.
--
-- The later "ensure"/"add" migrations in this folder assume that a base
-- `public.entries` table already exists (it was originally created by hand,
-- see the recommended schema in README.md). This bootstrap migration recreates
-- that base table so a brand-new database (e.g. a fresh local Supabase stack)
-- can apply the full migration history from scratch.
--
-- Only the columns that are NOT added by later migrations are created here.
-- The following columns are intentionally omitted because dedicated migrations
-- add them: image_path/image_paths, water, "vitaminGiven", "calciumD3Given",
-- user_id, pet_id and created_at.
--
-- Idempotent + safe on existing databases (no-op when the table already exists).

create extension if not exists pgcrypto;

create table if not exists public.entries (
  id uuid primary key default gen_random_uuid(),
  date date not null,
  food text,
  weight numeric,
  length numeric,
  mood text,
  notes text,
  "hasPooped" boolean not null default false,
  "isShedding" boolean not null default false,
  "calciumGiven" boolean not null default false,
  is_brumating boolean not null default false
);

-- Refresh PostgREST schema cache when available.
do $$
begin
  perform pg_notify('pgrst', 'reload schema');
exception
  when undefined_function then
    null;
end $$;
