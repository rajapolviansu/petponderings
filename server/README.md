# pet-ponderings backend (Vaihe 1-4)

Fastify + TypeScript + Drizzle ORM -backend, joka tulee korvaamaan Supabasen.
Ks. `docs/SUPABASE_MIGRATION_PLAN.md`. Backend ei ole vielä kytketty
frontendiin (vaihe 5) — se on testattavissa suoraan HTTP-kutsuilla.

## Kehitys

```bash
cd server
cp .env.example .env   # täytä DATABASE_URL ja JWT_SECRET
npm install
npm run db:migrate     # ajaa Drizzle-migraatiot kohdetietokantaan
npm run dev             # käynnistää palvelimen osoitteeseen http://localhost:3001
```

## Endpointit

- `GET /health` — terveystarkistus
- `POST /auth/register` — `{ email, password }`
- `POST /auth/login` — `{ email, password }`
- `POST /auth/logout`
- `POST /auth/reset-password` — `{ email }` aloittaa resetin, `{ token, password }`
  vaihtaa salasanan
- `GET /auth/session` — palauttaa kirjautuneen käyttäjän evästeen perusteella
  (`{ user: null }` jos ei kirjautunut)
- `GET /auth/me` — kuten `/auth/session`, mutta vaatii kirjautumisen (401 jos ei)

Kirjautuminen tallennetaan JWT:nä httpOnly-evästeeseen (`pp_session`).

### Lemmikit, jäsenyydet, merkinnät ja ruokaopas (vaihe 2)

Kaikki alla olevat reitit vaativat kirjautumisen. Lemmikkikohtaiset reitit
tarkistavat lisäksi kutsujan jäsenyyden/roolin per pyyntö (`src/plugins/petAuth.ts`,
`src/lib/petAccess.ts`) — tämä korvaa Supabasen RLS-käytännöt sovellustasolla.
Roolit ovat `owner`, `editor` ja `viewer`; `owner`/`editor` saavat muokata,
kaikki jäsenet saavat lukea, ja vain `owner` hallitsee jäsenyyksiä.

- `GET /pets` — kutsujan hyväksytyt lemmikit
- `POST /pets` — `{ name, species, memberEmails? }`, luo lemmikin, tekee
  kutsujasta hyväksytyn omistajan ja lisää `memberEmails`-osoitteet odottavina
  (`owner`-roolin) kutsuina — vastaa nykyistä `create_pet_with_memberships`-RPC:tä
- `GET /pets/:petId` — 404 jos kutsuja ei ole jäsen
- `PATCH /pets/:petId` — `{ name?, species? }`, vain `owner`
- `DELETE /pets/:petId` — vain `owner`
- `POST /pet-memberships/claim` — liittää odottavat sähköposti-kutsut kutsujan
  tiliin, jos kutsujan oma sähköposti täsmää — vastaa
  `claim_pet_memberships_for_current_user`-RPC:tä; frontendin kannattaa
  kutsua tätä kirjautumisen/lemmikkien haun yhteydessä
- `GET /pets/:petId/members` — jäsenlista
- `POST /pets/:petId/members` — `{ email, role? }` (oletus `viewer`), vain
  `owner`; 409 jos kyseinen sähköposti on jo jäsen
- `PATCH /pets/:petId/members/:memberId` — `{ role }`, vain `owner`; 409 jos
  muutos jättäisi lemmikin ilman yhtään hyväksyttyä omistajaa
- `DELETE /pets/:petId/members/:memberId` — vain `owner`, sama 409-suoja
- `GET /pets/:petId/entries` — merkinnät päivämäärän mukaan (uusin ensin)
- `POST /pets/:petId/entries` — vaatii `owner`/`editor`-roolin
- `GET /pets/:petId/entries/:entryId`
- `PATCH /pets/:petId/entries/:entryId` — vaatii `owner`/`editor`-roolin
- `DELETE /pets/:petId/entries/:entryId` — vaatii `owner`/`editor`-roolin
- `GET /pets/:petId/food-guide` — `{ foodGuide: null }` jos ei vielä tallennettu
- `PUT /pets/:petId/food-guide` — `{ content, foodLists }` (upsert), vaatii
  `owner`/`editor`-roolin

### Merkinnän kuvat (vaihe 3)

Korvaa Supabase Storagen. Kuvat tallennetaan levylle `STORAGE_DIR`-hakemistoon
(oletus `uploads/`, tuotannossa Docker-volume) poluilla
`<petId>/<entryId>/<uuid>.<pääte>`. Sallitut tyypit ovat `image/jpeg`,
`image/png`, `image/webp` ja `image/gif`, koko enintään 50MiB (sama raja kuin
nykyisessä Supabase-oletuksessa) ja enintään 3 kuvaa per merkintä. Tyyppi
päätellään ladatun tiedoston oikeista tavuista (magic bytes,
`src/lib/imageStorage.ts#sniffImageMimeType`), ei asiakkaan ilmoittamasta
Content-Typesta, joka on aina väärennettävissä.

- `POST /pets/:petId/entries/:entryId/images` — `multipart/form-data`,
  kenttä `file`; vaatii `owner`/`editor`-roolin. Palauttaa
  `{ entry, path, url }`, jossa `url` on heti käytettävä signeerattu linkki.
- `GET /pets/:petId/entries/:entryId/images/signed-url?path=...` — palauttaa
  uuden `{ url }`:n olemassa olevalle, kyseiseen merkintään kuuluvalle
  polulle (tunnin voimassaoloaika, ks. `src/lib/imageSigning.ts`); vastaa
  frontendin `resolveStorageImageUrl.ts`:n `createSignedUrl`-kutsua
- `DELETE /pets/:petId/entries/:entryId/images` — `{ path }`, vaatii
  `owner`/`editor`-roolin; poistaa tiedoston levyltä ja polun
  `imagePaths`-listalta
- `GET /storage/image?path=&expires=&signature=` — julkinen (ei
  kirjautumista) allekirjoitettujen linkkien tarjoilureitti; HMAC lasketaan
  `JWT_SECRET`:llä, linkki vanhenee automaattisesti

Reset-tokenia ei lokiteta eikä tallenneta selkokielisenä minnekään — vain sen
bcrypt-hash päätyy tietokantaan. Sähköpostilähetys puuttuu vielä (vaihe 3+);
paikallista kehitystä/testejä varten `EXPOSE_PASSWORD_RESET_TOKEN=true` saa
`/auth/reset-password`-vastauksen kaikumaan tokenin takaisin pyynnön
tekijälle. Pidä tämä pois päältä tuotannossa.

### Realtime (vaihe 4)

Korvaa Supabasen `postgres_changes`-kanavat. `GET /realtime` on
WebSocket-endpoint (vaatii kirjautumisen samalla `pp_session`-evästeellä
kuin muut reitit — kirjautumaton yhteys hylätään 401:llä jo
handshake-vaiheessa). Yhteyden avauduttua asiakas liittyy/poistuu
lemmikkikohtaisista huoneista viesteillä:

```json
{ "type": "join", "petId": "<uuid>" }
{ "type": "leave", "petId": "<uuid>" }
```

`join` vastataan `{ "type": "joined", "petId": ... }`:lla jos kutsuja on
kyseisen lemmikin jäsen, muuten `{ "type": "error", "message": ..., "petId": ... }`.
Huoneen jäsenille lähetetään `{ "type": "change", "table": ..., "petId": ... }`
aina kun kyseisen lemmikin `entries`, `pets`, `pet_members` tai `food_guide`
-rivit muuttuvat (ei sisällä itse dataa, samaan tapaan kuin nykyiset
Supabase-realtime-kuuntelijat — asiakas hakee tuoreen datan tavallisella
REST-kutsulla saatuaan viestin). Toteutus: `server/src/realtime/rooms.ts`
(huonerekisteri ja broadcast) ja `server/src/realtime/websocket.ts`
(yhteyden autentikointi ja liittymisprotokolla).

Frontendin kytkeminen tähän (reconnect/backoff mukaan lukien) tehdään
vaiheessa 5 nykyisten Supabase-kanavien tilalle.

## Docker

> Koko sovellus (Postgres + backend + nginx/frontend) nousee kerralla juuren
> `docker-compose.yml`-tiedostosta: `docker compose up --build`. Se hoitaa myös
> migraatiot, volumet ja käynnistysjärjestyksen — ks. juuren `README.md`,
> osio "Docker Compose stack". Alla oleva kuvaa image'n itsenäisen ajon.

`server/Dockerfile` on monivaiheinen: build-vaihe ajaa `npm ci` + `npm run build`
(tsc), ajovaihe asentaa vain tuotantoriippuvuudet (`npm ci --omit=dev`) ja
kopioi valmiin `dist/`:n. Prosessi ajetaan `node`-käyttäjänä (uid 1000), ei
roottina.

```bash
cd server
docker build -t pet-ponderings-server .
docker run -d --name pet-ponderings-server \
  -p 3001:3001 \
  -v pet-ponderings-uploads:/app/uploads \
  -e DATABASE_URL=postgres://postgres:postgres@postgres:5432/pet_ponderings \
  -e JWT_SECRET=<vähintään-16-merkkiä> \
  -e CORS_ORIGIN=https://pets.busydays.fi \
  -e COOKIE_SECURE=true \
  pet-ponderings-server
```

### Portti

`EXPOSE 3001` vastaa `src/env.ts`:n `PORT`-oletusta. `PORT` toimii myös
ajonaikaisena ylikirjoituksena — myös image'n `HEALTHCHECK` seuraa sitä.
`HOST`-muuttujaa ei ole eikä tarvita: `src/index.ts` kuuntelee jo `0.0.0.0`:aa.

### Kuvien levytila (`STORAGE_DIR`)

Merkintöjen kuvat kirjoitetaan levylle (`src/lib/imageStorage.ts`), eivät
tietokantaan. Image asettaa `STORAGE_DIR=/app/uploads` ja julistaa sen
`VOLUME`:ksi, **mutta se on silti muistettava mountata** — ilman pysyvää
volumea jokainen käyttäjän lataama kuva katoaa joka uudelleenjulkaisussa.
Nimetty volume (yllä) tai bind mount käy; bind mountin täytyy olla uid 1000:n
kirjoitettavissa, muuten kuvien tallennus epäonnistuu.

### Migraatiot

`npm run db:migrate` käyttää `tsx`:ää, joka on devDependency eikä siksi ole
mukana ajovaiheen image'ssa. `tsc` kääntää myös migraatio-CLI:n, joten
tuotannossa migraatiot ajetaan samasta image'sta ilman `tsx`:ää:

```bash
docker run --rm \
  -e DATABASE_URL=postgres://... \
  -e JWT_SECRET=<sama-kuin-palvelimella> \
  pet-ponderings-server npm run db:migrate:prod
```

`src/db/migrate.ts` lukee SQL-migraatiot polusta `./drizzle` suhteessa
työhakemistoon, joten `drizzle/`-hakemisto kopioidaan image'en.

Compose-pinossa tätä ei tarvitse tehdä käsin: `migrate`-palvelu ajaa saman
komennon kertaluontoisesti ja `backend` käynnistyy vasta sen onnistuneen
poistumisen jälkeen.

### Terveystarkistus

`HEALTHCHECK` kutsuu `GET /health`:iä 30 s välein (10 s käynnistysaika) ja
vaatii vastaukseksi `{"status":"ok"}`. Tilan näkee komennolla
`docker inspect --format '{{.State.Health.Status}}' pet-ponderings-server`.

## Testit

```bash
npm test
```

Testit ajavat Drizzle-migraatiot erilliseen `pet_ponderings_test`-tietokantaan
(oletusarvo, ylikirjoitettavissa `TEST_DATABASE_URL`-muuttujalla) ja tyhjentävät
taulut jokaisen testin jälkeen. Vaatii saman paikallisen Postgresin kuin
`db:migrate`.

## Skeema

`src/db/schema.ts` sisältää Drizzle-skeeman tauluille `users`, `pets`,
`pet_members`, `entries` ja `food_guide`, johdettuna nykyisistä
`supabase/migrations/*.sql`-tiedostoista. `users`-taulu korvaa Supabasen
`auth.users`-taulun.
