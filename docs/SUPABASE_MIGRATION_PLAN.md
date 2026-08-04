# Supabasesta luopuminen — migraatiosuunnitelma

Tavoite: korvata Supabase (Auth, Database, Storage, Realtime) omalla
Node.js-backendilla siten, että nykyinen React/Vite-SPA-frontend ja
offline-first-arkkitehtuuri (`src/offline/`, ks. `docs/OFFLINE_SUPPORT.md`)
säilyvät pääosin ennallaan — vain datakerros vaihtuu.

## Nykytila (lähtökohta)

- **Frontend**: React 18 + TypeScript + Vite SPA, PWA, offline-tuki IndexedDB:llä.
- **Backend**: ei ole — kaikki kutsuu suoraan Supabasea selaimesta.
- **Supabase-käyttö**:
  - Auth: sähköposti/salasana, salasanan resetointi, magic link -kutsut
    (`src/components/Login.tsx`, `src/App.tsx`)
  - Database: taulut `entries`, `pets`, `food_guide`, `pet_members` +
    RPC-funktiot `claim_pet_memberships_for_current_user` ja
    `create_pet_with_memberships`
  - RLS: per-user/per-pet-oikeudet 20 migraatiotiedostossa
    (`supabase/migrations/`)
  - Storage: kuvat entrylle (`EntryForm.tsx`, `resolveStorageImageUrl.ts`)
  - Realtime: `postgres_changes`-kanavat `entries`, `pets`, `pet_members`,
    `food_guide`-tauluille
- **Deploy**: Docker multi-stage build, Vite-buildiin bakataan
  `VITE_SUPABASE_*`-env-muuttujat build-aikana, nginx tarjoilee staattisen
  buildin.

## Kohdearkkitehtuuri

| Osa-alue | Ratkaisu |
|---|---|
| API-runko | Node.js + TypeScript + Fastify, uusi `server/`-hakemisto samaan repoon |
| Tietokanta | Sama Postgres-skeema, itse hostattuna (Docker-kontti), Drizzle ORM |
| Auth | JWT (httpOnly-cookie) + bcrypt, oma `users`-taulu korvaa Supabasen `auth.users`-taulun |
| Oikeudet (RLS:n tilalle) | Middleware/query-tason tarkistukset per pet/entry-omistajuudelle, samalla logiikalla kuin nykyiset RLS-migraatiot |
| Storage | Kuvat Docker-volumeen levylle tai MinIO (S3-yhteensopiva), oma upload/signed-URL-endpoint |
| Realtime | WebSocket (`@fastify/websocket`), broadcast pet-kohtaisiin "huoneisiin" |
| RPC-funktiot | Tavalliset API-endpointit, jotka ajavat saman transaktiologiikan |
| Deploy | `docker-compose.yml`: postgres + backend + nginx/frontend |

## Tilannekatsaus

| Vaihe | Kuvaus | Tila |
|---|---|---|
| 1 | Backend-skeleton, DB-yhteys, Auth | ✅ Toteutettu |
| 2 | Entries/Pets/Food guide -CRUD + oikeustarkistukset | ✅ Toteutettu |
| 3 | Kuvien tallennus (Storage-korvaaja) | ✅ Toteutettu |
| 4 | Realtime (WebSocket) | 🔄 Backend valmis, frontendin reconnect-suunnitelma tekemättä |
| 5 | Frontendin siirto omaan APIin | ⏳ Jaettu issueihin [#100](https://github.com/Rosakai-Labs/pet-ponderings/issues/100)–[#105](https://github.com/Rosakai-Labs/pet-ponderings/issues/105) |
| 6 | Deploy ja migraatioiden ajo | ⏳ Ei aloitettu |

Frontend käyttää siis toistaiseksi edelleen Supabasea normaalisti — `server/`
on rakennettu ja testattu rinnalla, mutta ei vielä kytketty siihen.

## Vaiheistus

Jokainen vaihe tehdään ja tarkistetaan erikseen ennen seuraavaan siirtymistä.
Frontend pysyy Supabasea käyttävänä kunnes vaihe 5 on valmis, joten sovellus
on koko ajan toimiva.

### Vaihe 1 — Backend-skeleton, DB-yhteys, Auth ✅ Toteutettu
- [x] Uusi `server/` (Fastify + TypeScript), oma `package.json`/`tsconfig.json`
- [x] Postgres-yhteys (Drizzle ORM), skeema johdettu nykyisistä
  `supabase/migrations/*.sql`-tiedostoista (taulut `users`, `entries`,
  `pets`, `pet_members`, `food_guide`)
- [x] Migraatiotyökalu (Drizzle Kit) uusille migraatioille
- [x] Auth-endpointit: `POST /auth/register`, `POST /auth/login`,
  `POST /auth/logout`, `POST /auth/reset-password`, `GET /auth/session`
- [x] JWT httpOnly-cookie, bcrypt-salasanahash
- [x] Perus-terveystarkistus (`GET /health`)
- [x] **Ei vielä** kytketty frontendiin — vain backend pystyssä ja
  testattavissa esim. curlilla/Postmanilla

Katso [`server/README.md`](../server/README.md) käyttöohjeille.

### Vaihe 2 — Entries/Pets/Food guide -CRUD + oikeustarkistukset ✅ Toteutettu
- [x] REST-endpointit: `pets`, `pet_members`, `entries`, `food_guide`
  (CRUD + listaus, suodatus pet_id:n mukaan)
- [x] Middleware, joka tarkistaa käyttäjän pet-jäsenyyden per pyyntö
  (korvaa RLS-käytännöt sovellustasolla, ks. `server/src/plugins/petAuth.ts`
  ja `server/src/lib/petAccess.ts`)
- [x] `claim_pet_memberships_for_current_user` ja
  `create_pet_with_memberships` -logiikka omina endpointteina
  (transaktiona, sama käyttäytyminen kuin nykyisissä RPC-funktioissa,
  ks. `server/src/routes/petMemberships.ts`)
- [x] Kutsut testattavissa suoraan API:a vasten, frontend ei vielä muutu

### Vaihe 3 — Kuvien tallennus (Storage-korvaaja) ✅ Toteutettu
- [x] Upload-endpoint (`POST /pets/:petId/entries/:entryId/images`,
  multipart/form-data), tallennus levylle `STORAGE_DIR`-hakemistoon
  (Docker-volume tuotannossa), ks. `server/src/lib/imageStorage.ts` ja
  `server/src/routes/entryImages.ts`
- [x] Kuvien haku: signeerattu URL-endpoint (`GET
  /pets/:petId/entries/:entryId/images/signed-url` palauttaa lyhytikäisen
  `/storage/image`-linkin) vastaamaan nykyistä `resolveStorageImageUrl.ts`
  -logiikkaa (`createSignedUrl`), ks. `server/src/lib/imageSigning.ts` ja
  `server/src/routes/storage.ts`
- [x] Poisto-endpoint (`DELETE /pets/:petId/entries/:entryId/images`)
- [x] Tiedostokoon/tyypin validointi: 50MiB-raja (sama kuin nykyinen
  Supabase-oletus) ja sallitut tyypit `image/jpeg|png|webp|gif`
- [x] Enintään 3 kuvaa per merkintä palvelinpuolella, sama raja kuin
  frontendin `MAX_ENTRY_IMAGES`
- [x] Testit: `server/test/entryImages.test.ts`

### Vaihe 4 — Realtime (WebSocket) 🔄 Backend valmis
- [x] `@fastify/websocket`, kirjautuneen käyttäjän liittyminen
  pet-kohtaisiin huoneisiin (`pet:<id>`), ks. `server/src/realtime/`
- [x] Broadcast entries/pets/pet_members/food_guide-muutoksista huoneen
  jäsenille (CRUD-endpointtien yhteydessä, ks. `broadcastToPetRoom`-kutsut
  reiteissä `entries.ts`, `pets.ts`, `petMembers.ts`, `foodGuide.ts`)
- [ ] Frontendin reconnect/backoff-logiikka suunniteltava samaan tapaan kuin
  nykyinen Supabase-realtime-kuuntelu (tehdään vaiheen 5 yhteydessä, kun
  frontend siirtyy käyttämään tätä WebSocket-endpointtia)

### Vaihe 5 — Frontendin siirto omaan APIin ⏳ Jaettu issueihin

Vaihe on pilkottu erillisiksi GitHub-issueiksi, jotka tehdään pääosin
alla olevassa järjestyksessä (5.2–5.5 riippuvat issuesta 5.1):

- [ ] [#100](https://github.com/Rosakai-Labs/pet-ponderings/issues/100) —
  Vaihe 5.1: Uusi `src/apiClient.ts` korvaa `src/supabaseClient.ts`,
  auth-kutsujen siirto
- [ ] [#101](https://github.com/Rosakai-Labs/pet-ponderings/issues/101) —
  Vaihe 5.2: Entries/Pets/Food guide -datakutsujen (`.from(...)`,
  RPC-korvaajat) siirto apiClientiin
- [ ] [#102](https://github.com/Rosakai-Labs/pet-ponderings/issues/102) —
  Vaihe 5.3: Kuvien lataus/haku siirto Storage-korvaajaan
- [ ] [#103](https://github.com/Rosakai-Labs/pet-ponderings/issues/103) —
  Vaihe 5.4: Realtime-kanavien siirto WebSocketiin + reconnect/backoff
- [ ] [#104](https://github.com/Rosakai-Labs/pet-ponderings/issues/104) —
  Vaihe 5.5: Offline-sync (`src/offline/syncOutbox.ts`) siirto uuden
  API:n mukaiseksi
- [ ] [#105](https://github.com/Rosakai-Labs/pet-ponderings/issues/105) —
  Vaihe 5.6: Testien/mockien päivitys ja `@supabase/supabase-js`:n
  poisto `package.json`:sta

### Vaihe 6 — Deploy ja migraatioiden ajo ⏳ Ei aloitettu
- [ ] `docker-compose.yml`: `postgres` + `backend` (uusi Fastify-palvelu) +
  `nginx` (frontend, kuten nyt)
- [ ] Migraatioiden ajo käynnistyksessä/CI:ssä (Drizzle Kit migrate)
- [ ] `Dockerfile`/`nginx.conf` päivitys tarpeen mukaan (esim. reverse proxy
  `/api`-poluille backendiin)
- [ ] `.env.example` päivitys uusilla muuttujilla (`DATABASE_URL`,
  `JWT_SECRET`, storage-polku/S3-tunnukset), vanhat `VITE_SUPABASE_*`
  poistetaan
- [ ] Vanhan Supabase-projektin alasajo vasta kun kaikki on varmistettu
  toimivaksi tuotannossa

## Riskit / huomioita

- RLS:n korvaaminen sovelluslogiikalla vaatii huolellisen läpikäynnin,
  ettei mikään pet/entry-oikeustarkistus unohdu (erityisesti jaetut
  lemmikit, `pet_members`-mallilla).
- Realtime + offline-outbox-yhdistelmä on herkin osa — WebSocket-katkojen
  ja offline-synkin yhteispeli testattava kattavasti.
- Kuvien migraatio: olemassa olevat Supabase Storagessa olevat kuvat
  pitää siirtää uuteen tallennuspaikkaan ennen vanhan projektin sulkemista.
- Suositellaan rinnakkaiskäyttöä (feature-flagilla tai erillisellä
  ympäristöllä) ennen täyttä siirtoa tuotantoon.
