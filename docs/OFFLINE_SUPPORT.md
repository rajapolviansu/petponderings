# Offline support — design plan

This document describes the planned architecture for making Pet Ponderings
(agama-tracker) usable offline. **Nothing here is implemented yet** — this is
a design plan to align on before writing code.

## Context

Pet Ponderings is a Finnish-language pet diary PWA (React 18 + TypeScript +
Vite, Tailwind, no router, no state library) backed entirely by Supabase
(Postgres + Auth + Storage + Realtime), deployed as a static SPA behind
nginx. Users log daily diary entries (food, water, weight, shedding,
medication, etc.), maintain a shared per-pet food guide, and want the app
usable when connectivity drops — e.g. logging a pet's day from a location
with no signal.

Today "offline support" is only a facade: `public/sw.js` is a hand-written,
non-Workbox service worker that blanket cache-first's every request
(including cross-origin Supabase calls, which just fail through to network)
and precaches a fixed asset list that doesn't include Vite's hashed build
output — so after any deploy it likely serves stale or broken assets. There
is no client-side data cache, no write queue, and the app also references
`.png` manifest icons that don't exist in `public/` (only `.svg` files do).
All reads/writes go straight through `@supabase/supabase-js` with zero
fallback.

## Decided scope

Confirmed with the user: **read cached data offline, and queue writes
(add/edit/delete diary entries, edit food guide) offline for automatic sync
on reconnect. Photo attachments are deferred** — skipped while offline,
addable once back online. This avoids storing image blobs in IndexedDB and
keeps the sync/outbox logic simple.

## Architecture

### 1. Proper PWA shell — replace the hand-rolled service worker

- Add `vite-plugin-pwa` (Workbox-based) as a dev dependency; remove
  `public/sw.js` and the manual `navigator.serviceWorker.register('/sw.js')`
  block in `index.html` (lines 22-35).
- Configure in `vite.config.ts`:
  - `registerType: 'autoUpdate'`.
  - `manifest`: reuse the content of `public/manifest.json`, but fix the
    icons array to only reference files that actually exist
    (`favicon.svg`, `icon-192x192.svg`, `icon-512x512.svg`,
    `type: "image/svg+xml"`) instead of the nine non-existent `.png` sizes —
    fixing a real installability bug while we're touching this area. Delete
    `public/manifest.json` and its `<link rel="manifest">`/icon `<link>`
    tags in `index.html` (lines 11-16); the plugin generates and injects
    `manifest.webmanifest` + icon links automatically.
  - `workbox.runtimeCaching`: use Vite's `loadEnv` to read
    `VITE_SUPABASE_URL` at config time and build a precise `urlPattern`
    (matching that origin, since Supabase is cross-origin from the app):
    - `NetworkFirst` for `.../rest/v1/*` (Supabase REST reads), short
      `networkTimeoutSeconds` (~4s) so it falls back to cache quickly when
      offline, small `maxAgeSeconds`.
    - `CacheFirst` for `.../storage/v1/object/*` (entry photos), longer
      expiration — this is what actually lets previously-viewed photos
      render offline.
  - `navigateFallback: '/index.html'` for SPA routing.

### 2. Local persistence layer (new, from scratch — nothing exists to build on)

New `src/offline/` directory using the `idb` library (small Promise wrapper
over IndexedDB; add as a runtime dependency):

- **`src/offline/db.ts`** — opens `pet-ponderings-offline` IndexedDB DB with
  object stores:
  - `pets` — single record keyed `"all"`: `{ pets: Pet[], cachedAt }`.
  - `entries` — keyed by `petId`: `{ petId, entries: DiaryEntry[], cachedAt }`.
  - `foodGuides` — keyed by `petId`: `{ petId, content, foodLists, updatedAt, cachedAt }`.
  - `outbox` — keyed by mutation `id` (uuid), indexed by `createdAt` for
    FIFO ordering.
- **`src/offline/cache.ts`** — typed helpers: `cachePets`/`readCachedPets`,
  `cacheEntries`/`readCachedEntries`, `cacheFoodGuide`/`readCachedFoodGuide`.
- **`src/offline/outbox.ts`** — `QueuedMutation` union type
  (`entry-insert`, `entry-update`, `entry-delete`, `food-guide-upsert`)
  plus `enqueueMutation`, `listQueuedMutations`, `removeMutation`,
  `countQueuedMutations`. `food-guide-upsert` enqueue replaces any existing
  queued mutation for the same `petId` (only the latest edit needs to sync,
  not every intermediate keystroke-save).
- **`src/offline/syncOutbox.ts`** — `flushOutbox()` replays queued
  mutations in order against the real Supabase calls (mirrors the existing
  insert/update/delete/upsert logic already in `App.tsx` and
  `FoodGuide.tsx`), removing each from the outbox on success and stopping
  (leaving the rest queued) on the first failure.
- **`src/hooks/useOnlineStatus.ts`** — hook wrapping `navigator.onLine` +
  `window` `online`/`offline` listeners.

### 3. Wiring into `App.tsx` (the sole data-orchestration component)

- Use `useOnlineStatus()` for an `isOnline` flag and track
  `pendingSyncCount` from `countQueuedMutations()`.
- `loadPets()` (line 165) and `fetchEntries()` (line 200): on successful
  fetch, write through to `cachePets`/`cacheEntries`; on fetch failure or
  when `!isOnline`, fall back to `readCachedPets`/`readCachedEntries`
  instead of clearing state to an error, so the UI still shows the
  last-known data.
- `addEntry`/`updateEntry`/`deleteEntry` (lines 321-389): when offline (or
  the network call throws while `!navigator.onLine`), skip the Supabase
  call — apply the optimistic update directly to `entries` state +
  `cacheEntries`, and `enqueueMutation(...)` instead. Entries already get a
  client-generated UUID in `EntryForm.tsx:202` (`crypto.randomUUID()`)
  before `onAdd` is called, so offline-created rows already have a stable
  id to reconcile against once synced — no schema change needed.
- On `isOnline` transitioning false → true: call `flushOutbox()`, then
  re-run `loadPets`/`fetchEntries` to reconcile with any realtime changes
  missed while disconnected (the existing Postgres-changes subscriptions in
  lines 121-157 naturally resume once the socket reconnects).
- Add a small `OfflineBanner` component (new
  `src/components/OfflineBanner.tsx`) rendered near the top of the shell:
  shows "offline, changes will sync" while `!isOnline`, and a pending-count/
  "synced" indicator while a non-empty outbox is draining.

### 4. Wiring into `FoodGuide.tsx`

- Same cache-then-network read pattern for `loadGuide` (line 205): cache
  via `cacheFoodGuide`, fall back to `readCachedFoodGuide` on
  failure/offline.
- `saveFoodGuide` (line 292) / `handleSave` / `handleFoodSave`: when
  offline, apply the optimistic local state update and
  `enqueueMutation({ kind: 'food-guide-upsert', ... })` instead of calling
  `supabase.from('food_guide').upsert`.

### 5. Wiring into `EntryForm.tsx` (photo upload deferred while offline)

- Use `useOnlineStatus()` directly inside `EntryForm` (it's rendered from
  both `App.tsx:798` for new entries and `EntryList.tsx:38` for edit mode,
  so reading the hook locally avoids threading a prop through both call
  sites).
- When offline, disable the image `<input type="file">` (around lines
  360-367) and show a short notice that photos can be added once back
  online, instead of letting `handleImageFileChange`'s Supabase Storage
  upload fail silently.

### 6. Tests

- `src/offline/db.test.ts` (new): use `fake-indexeddb` (new devDependency)
  so outbox/cache tests run under Vitest/jsdom without a real IndexedDB.
  Cover enqueue/list/remove ordering and the food-guide-upsert "latest
  wins" replace behavior.
- `src/hooks/useOnlineStatus.test.ts` (new): toggle via dispatched
  `online`/`offline` window events.
- Extend `src/App.integration.test.tsx`: simulate offline
  (`navigator.onLine = false` + firing `offline` event) and assert
  `addEntry` queues a mutation (via the existing `createSupabaseMock.ts` —
  assert `supabase.from('entries').insert` is *not* called) while the entry
  still appears in the list optimistically; then simulate reconnect and
  assert the queued mutation gets flushed.

## Known limitations

- No merge/conflict resolution for concurrent edits — last-write-wins,
  consistent with today's online behavior (there's no optimistic-
  concurrency check today either).
- Photos picked while offline are not queued; user must reattach them
  after reconnecting.
- Sync is triggered by the browser's `online` event plus initial mount;
  there's no periodic background retry if that event is missed (acceptable
  for a single-page session — the user will notice the offline banner).
- First-ever app load still requires connectivity once to populate the
  cache.

## Verification (once implemented)

1. `npm run dev`, load the app while online (populates IndexedDB cache +
   service worker precache), then use browser devtools to go offline
   (Network tab → Offline, or toggle `navigator.onLine`):
   - Confirm previously-loaded pets/entries/food guide still render.
   - Add a diary entry, edit an existing one, delete one, and edit the food
     guide — confirm each applies optimistically and the offline banner
     shows a pending-sync indicator.
   - Confirm the photo picker is disabled with a notice.
2. Go back online and confirm the outbox flushes automatically (queued
   mutations disappear, banner clears, and reloading confirms the writes
   actually landed in Supabase).
3. `npm run build && npm run preview` to confirm the generated service
   worker precaches hashed build assets correctly (check Application tab →
   Cache Storage) and that the manifest/icons no longer 404.
4. `npm run test` — new offline/outbox/hook tests plus the extended
   integration test all pass.
