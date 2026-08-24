# One-off scripts

Not application code: nothing here is imported by `src/`, and this directory
isn't copied into the Docker image (`server/Dockerfile` only builds `src/`).
Run these by hand with `tsx` when you need them.

## `migrateSupabaseStorageImages.ts`

Moves images that predate the Supabase -> in-house backend migration
(see `docs/SUPABASE_MIGRATION_PLAN.md`) out of Supabase Storage and into this
backend's `STORAGE_DIR`, rewriting `entries.image_paths` to the shape the app
actually resolves today (`<petId>/<entryId>/<uuid>.<ext>`,
`src/lib/imageStorage.ts#buildImageStoragePath`). The old frontend wrote flat
`<petId>/<file>` paths straight to Supabase Storage; those don't match that
shape and silently resolve to nothing in the UI
(`src/utils/resolveStorageImageUrl.ts`) - this script is what actually fixes
that, rather than just working around it.

### Credentials

The script needs the **old** Supabase project's URL and `service_role` key
(Project Settings -> API). Those stopped being part of the app's own
configuration back in migration phase 5.6/6.5 and deliberately aren't going
back in as environment variables - there's no `SUPABASE_URL`/`SUPABASE_KEY` in
`.env.example` for this. Instead, pass them directly to the script - preferably
via a local, gitignored JSON file, since a `--supabase-key=...` flag usually
ends up sitting in your shell history and in `ps`/process-listing output:

```json
{ "url": "https://xxxx.supabase.co", "serviceRoleKey": "..." }
```

```bash
npm run migrate:supabase-storage -- --credentials-file=./old-supabase-creds.json
```

or, if that's not convenient, the two flags directly:

```bash
npm run migrate:supabase-storage -- --supabase-url=https://xxxx.supabase.co --supabase-key=<service_role_key>
```

Run `npm run migrate:supabase-storage -- --help` for the full flag list.

### Survey first, then a copy, then --apply

The script defaults to a **dry run**: it reads `entries.image_paths` (via
the same `DATABASE_URL` the backend itself uses) and lists the Supabase
Storage bucket, then prints a report - how many paths are already the new
shape, how many are the old flat shape, how many of those still exist in
Supabase Storage vs. are already gone, and how many storage objects aren't
referenced by any entry at all. Nothing is written in this mode. This is
also how you answer "how many old images are there really" before touching
anything.

Once you're confident:

1. Point `DATABASE_URL` (and `STORAGE_DIR`, if you want the migrated files
   somewhere specific) at a **copy** of the database, not production.
2. Re-run with `--apply` (add `--pet-id=<uuid>` first if you want to try it
   on a single pet - this scopes both the entry rewrites *and* the orphan
   quarantine below to that pet's own storage prefix, not just the entries).
   You'll get an interactive confirmation naming what's about to be written,
   unless you pass `--yes`.
3. Check the JSON report it writes (`--report`, defaults to
   `./storage-migration-report.json`) and spot-check a few migrated images
   in the UI - both the entry list and the lightbox - before doing the same
   run against the real thing.

### What it does with each path

- **Already the new shape** (`petId/entryId/file`): left untouched.
- **Old flat shape** (`petId/file`) **found in Supabase Storage**: downloaded,
  written under `STORAGE_DIR` at the new path, `image_paths` rewritten to
  point at it.
- **Old flat shape, missing from Supabase Storage**: the path is dropped
  from `image_paths` instead of being left behind - a value that can never
  resolve is worse than no value, since the app already treats "no image"
  as a normal, renderable state.
- **Old flat shape, but the downloaded bytes aren't a supported image type**
  (`src/lib/imageStorage.ts#sniffImageMimeType`): left unchanged and reported
  under `unsupported` in the JSON report, for a human to look at - guessing
  wrong here would silently corrupt the reference.
- **Any other shape** (already broken today, e.g. a bare filename with no
  folder): left untouched. There's nothing about the shape itself that says
  where such an object might live, so guessing would be worse than leaving it
  as the no-image state it already resolves to.

### Storage objects with no matching entry

A flat Supabase Storage path never carried an `entryId` - only the DB row
that references it does. So for every path still in `entries.image_paths`,
the entry that row belongs to is right there and the migration above uses it
directly. What's left over - objects in the bucket that no `image_paths`
value (old or new shape) points at at all - genuinely can't be attributed to
an entry; they're most likely uploads whose entry save never completed, or
leftovers from a delete that removed the DB row but not the storage object.

Rather than inventing a fake entry for them or silently dropping them, `--apply`
downloads each one into `STORAGE_DIR/_unmigrated-orphans/` (a flat filename: a
short hash of the original path plus a sanitized, still-readable version of
it, so two different original paths can never collide into the same saved
file) and lists them in the JSON report, so a human can look them over and
decide - restore one onto a real entry by hand, or just delete it - once the
old Supabase project is otherwise ready to shut down.
