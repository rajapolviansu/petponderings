-- Cleanup legacy archive artifacts now that the app reads only public.entries.
drop function if exists public.restore_archived_entries_for_authenticated_user();
drop table if exists public.entries_legacy_unowned;

-- Refresh PostgREST schema cache when available.
do $$
begin
  perform pg_notify('pgrst', 'reload schema');
exception
  when undefined_function then
    null;
end $$;
