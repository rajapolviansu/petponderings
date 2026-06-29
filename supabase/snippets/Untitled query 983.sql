-- Local development seed data.
-- Runs automatically on `supabase start` (fresh) and `supabase db reset`.
-- NOTE: this is for LOCAL development only and is never pushed to production.

-- Ensure the API roles can use the public schema tables/functions.
-- Hosted Supabase grants these automatically; the local stack does not grant
-- DML on the tables created by this repo's migrations, which otherwise causes
-- "permission denied for table ..." errors in the app. RLS still applies.
grant usage on schema public to anon, authenticated, service_role;
grant select, insert, update, delete on all tables in schema public
  to anon, authenticated, service_role;
grant usage, select on all sequences in schema public
  to anon, authenticated, service_role;
grant execute on all functions in schema public
  to anon, authenticated, service_role;

-- Storage bucket used for diary entry images.
insert into storage.buckets (id, name, public)
values ('entry_images', 'entry_images', false)
on conflict (id) do nothing;

-- Deterministic test user for local end-to-end testing.
--   Email:    tester@petponderings.test
--   Password: test-123
do $$
declare
  test_user_id uuid := '90bbc15c-caaa-4de3-9cbc-23e17a55626c';
  test_email   text := 'tester@petponderings.test';
begin
  if not exists (select 1 from auth.users where email = test_email) then
    insert into auth.users (
      instance_id, id, aud, role, email, encrypted_password,
      email_confirmed_at, created_at, updated_at,
      raw_app_meta_data, raw_user_meta_data,
      confirmation_token, recovery_token, email_change_token_new, email_change
    ) values (
      '00000000-0000-0000-0000-000000000000',
      test_user_id, 'authenticated', 'authenticated', test_email,
      crypt('test-123', gen_salt('bf')),
      now(), now(), now(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      '{}'::jsonb,
      '', '', '', ''
    );

    insert into auth.identities (
      provider_id, user_id, identity_data, provider,
      last_sign_in_at, created_at, updated_at
    ) values (
      test_user_id::text, test_user_id,
      jsonb_build_object('sub', test_user_id::text, 'email', test_email, 'email_verified', true),
      'email', now(), now(), now()
    );
  end if;
end $$;
