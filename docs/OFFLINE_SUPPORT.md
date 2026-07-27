# Offline support

Pet Ponderings works offline: the app shell and previously-loaded data are
available without a connection, and add/edit/delete actions made offline are
queued and synced automatically once connectivity returns.

## Scope

**Reads are cached, writes are queued. Photo attachments are deferred.**
Viewing pets, diary entries, and the food guide works fully offline from
cached data. Adding/editing/deleting diary entries and editing the food
guide work offline and sync automatically on reconnect. Photos picked while
offline are **not** queued — the image picker is disabled offline with a
notice to add photos once back online. This keeps the sync/outbox logic
simple (no image blobs in IndexedDB).

## Architecture

### 1. PWA shell (`vite-plugin-pwa`)

`vite.config.ts` uses `VitePWA()` (`registerType: 'autoUpdate'`) instead of
the old hand-written `public/sw.js` + manual `navigator.serviceWorker.
register()` call. It:

- Generates `manifest.webmanifest` from a `manifest` config block, with an
  icons array that only references files that actually exist in `public/`
  (`icon-192x192.svg`, `icon-512x512.svg`) — the previous manifest/`index.html`
  referenced nine `.png` icon sizes that were never present, which broke
  installability.
- Configures `workbox.runtimeCaching`:
  - `NetworkFirst` for any request whose path includes `/rest/v1/` (Supabase
    REST reads), `networkTimeoutSeconds: 4` so it falls back to cache
    quickly when offline.
  - `CacheFirst` for `/storage/v1/object/` (entry photos), longer expiration
    — this is what lets previously-viewed photos render offline.
  - `navigateFallback: '/index.html'` for SPA routing.

**Gotcha we hit and fixed:** `urlPattern` functions are serialized via
`Function#toString()` by `workbox-build`, not evaluated in place — any
reference to an outer-scope variable (e.g. a Supabase origin computed from
`loadEnv` at config time) is silently dropped and becomes `undefined` at
runtime, breaking the whole route. The two `urlPattern` functions in
`vite.config.ts` are therefore self-contained, with the path segments
hardcoded as string literals — no closures. Build output was inspected
(`dist/sw.js`) to confirm the literal segments actually land in the
generated service worker.

### 2. Local persistence layer (`src/offline/`, using `idb`)

Every cache/outbox record is namespaced by `userId` — this matters because
the app is used from shared/family devices and pets can be shared between
multiple accounts, so nothing here can be keyed by pet or browser alone
without leaking data across accounts.

- **`db.ts`** — opens the `pet-ponderings-offline` IndexedDB database (v2)
  with four object stores: `pets` (keyed by `userId`), `entries` and
  `foodGuides` (both keyed by a composite `` `${userId}:${petId}` `` string,
  via `cacheKeyFor()`), and `outbox` (keyed by mutation `id`, indexed by
  both `createdAt` and `userId`). Also exports `resetOfflineDbForTests()`
  used by the test suite.
- **`cache.ts`** — `cachePets`/`readCachedPets`, `cacheEntries`/
  `readCachedEntries`, `cacheFoodGuide`/`readCachedFoodGuide` — all take
  `userId` as their first argument.
- **`outbox.ts`** — `QueuedMutation` union (`entry-insert`, `entry-update`,
  `entry-delete`, `food-guide-upsert`), every variant carrying `userId`,
  plus `enqueueMutation`, `listQueuedMutations(userId)`,
  `countQueuedMutations(userId)`, `removeMutation`. `food-guide-upsert`
  enqueue replaces any existing queued mutation for the same `userId` +
  `petId` (only the latest edit from *that* user needs to sync — a shared
  pet's other editor's queued edit is left alone). Also exports
  `outboxEvents` (a plain `EventTarget`) that fires a `"change"` event on
  every enqueue/remove, so any component can refresh a pending-sync count
  without prop drilling — `App.tsx` listens to it to keep the offline
  banner's count live even when `FoodGuide.tsx` enqueues independently.
- **`syncOutbox.ts`** — `flushOutbox(userId)` replays only that user's
  queued mutations, in order, against the real Supabase calls, removing
  each on success and stopping (leaving the rest queued) on the first
  failure. Scoping by `userId` means one account's failing/stuck mutation
  can never block another account's queue, and no account's queued writes
  can be replayed under a different session.
- **`src/hooks/useOnlineStatus.ts`** — hook wrapping `navigator.onLine` +
  `window` `online`/`offline` listeners.

### 3. `App.tsx`

- `useOnlineStatus()` drives an `isOnline` flag; `pendingSyncCount` tracks
  `countQueuedMutations(userId)` for the signed-in user, refreshed whenever
  `session?.user?.id` changes (reset to 0 when signed out) and on every
  `outboxEvents` `"change"`.
- `loadPets()`/`fetchEntries()`: bail out if there's no signed-in `userId`;
  otherwise skip the network call entirely when offline and read from
  cache (scoped to that `userId`); on a network failure while nominally
  online, fall back to cache too instead of clearing the UI to an error.
  On success, write through to the cache.
- `addEntry`/`updateEntry`/`deleteEntry`: when offline (or when the
  Supabase call throws while `navigator.onLine` is false), apply the
  optimistic update to `entries` state + cache and `enqueueMutation(...)`
  (tagged with the current `userId`) instead of touching Supabase. Entries
  already get a client-generated UUID in `EntryForm.tsx` before `onAdd` is
  called, so offline-created rows have a stable id to reconcile against
  once synced.
- A dedicated effect calls `flushOutbox(userId)` whenever **either**
  `isOnline` becomes true **or** `session?.user?.id` becomes available
  while already online — this covers the cold-start race where the app
  mounts online but Supabase's async session restore finishes after the
  first render, which previously could leave a queue stuck until the next
  online/offline transition. It then reloads pets/entries to reconcile
  with anything missed while disconnected.
- `OfflineBanner` (new `src/components/OfflineBanner.tsx`) renders near the
  top of the shell: an amber banner while offline (with a pending-count
  message if there's queued work), and a brief emerald "syncing" banner
  while a non-empty outbox is draining after reconnect.

### 4. `FoodGuide.tsx`

Same cache-then-network pattern for `loadGuide`. `saveFoodGuide` caches the
write locally first, then either calls the real Supabase upsert (online) or
enqueues a `food-guide-upsert` mutation (offline, or if the upsert throws
while offline).

### 5. `EntryForm.tsx`

Reads `useOnlineStatus()` directly (it's rendered both from `App.tsx` for
new entries and `EntryList.tsx` for edit mode, so reading the hook locally
avoids threading a prop through both call sites). The image file input is
disabled while offline with a notice that photos can be added once back
online.

## Tests

- `src/offline/db.test.ts` — cache round-trips, outbox FIFO ordering,
  `food-guide-upsert` "latest wins" replace behavior, and dedicated
  per-user isolation cases: caching two different `userId`s never leaks
  into each other's `readCached*` results, a shared pet's queued
  `food-guide-upsert` from one user doesn't get replaced by another user's
  edit, and `listQueuedMutations`/`countQueuedMutations` only ever return
  the requested user's own mutations. Uses `fake-indexeddb` (via
  `src/test/setup.ts`'s `import "fake-indexeddb/auto"`) so IndexedDB works
  under Vitest/jsdom.
- `src/hooks/useOnlineStatus.test.ts` — reflects `navigator.onLine` on
  mount and toggles on `online`/`offline` window events.
- `src/App.integration.test.tsx` ("App offline sync" describe block) —
  goes offline, submits a new entry, asserts `supabase.from('entries')
  .insert` was **not** called and the offline banner shows a pending count;
  then goes back online and asserts the outbox flushes (the insert lands,
  the banner clears). Also covers the shared-browser scenario directly:
  pre-seeds the cache under a different `userId`, renders the app signed in
  as the mocked user while offline, and asserts the other account's cached
  pet name never appears.

Run with `npm run test`.

## Known limitations

- No merge/conflict resolution for concurrent edits — last-write-wins,
  consistent with the app's existing online behavior (there was no
  optimistic-concurrency check before this either).
- Photos picked while offline are not queued; the user must reattach them
  after reconnecting.
- Sync triggers on the browser's `online` event, on sign-in, and on initial
  mount when already online/signed-in; there's no periodic background
  retry beyond that (acceptable for a single-page session — the offline
  banner makes the state visible).
- First-ever app load still requires connectivity once to populate the
  cache.
- Cache/outbox entries for a signed-out account are never proactively
  purged from IndexedDB — they simply become unreachable once no session
  uses that `userId` again. This is a storage-hygiene nit, not a
  data-leak: reads and outbox processing are always scoped to the
  currently signed-in `userId`, so a different account can never see or
  trigger another account's stale records.

## Manual verification

1. `npm run dev`, load the app while online (populates the IndexedDB cache
   and service worker precache), then go offline via devtools (Network tab
   → Offline):
   - Previously-loaded pets/entries/food guide still render.
   - Adding, editing, and deleting a diary entry, and editing the food
     guide, all apply optimistically and show the pending-sync banner.
   - The photo picker is disabled with a notice.
2. Go back online — the outbox flushes automatically (banner clears, and
   the writes land in Supabase).
3. `npm run build && npm run preview` — confirms the generated service
   worker precaches hashed build assets and that manifest/icons resolve
   (checked here via `curl` against `/`, `/sw.js`, `/manifest.webmanifest`,
   `/icon-192x192.svg` — all 200). Inspect `dist/sw.js` to confirm the
   `/rest/v1/` and `/storage/v1/object/` runtime-caching routes are present
   as literal strings (see the closure gotcha above).
