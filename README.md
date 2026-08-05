# Pet Ponderings 🐾

> Sydämellinen ja monipuolinen päiväkirja kaikille lemmikeillesi: syöminen, paino, terveys ja tärkeät hetket samassa näkymässä.

---

## 🐾 Mikä tämä on?

**Pet Ponderings** on React + TypeScript -sovellus, jolla seurataan lemmikkien arkea päiväkohtaisesti. Sovellus on suunniteltu tukemaan useita eri eläinlajeja, tarjoten lajikohtaisia ominaisuuksia ja seurantaa.

Sovelluksessa voi:

- luoda tilin sähköpostilla ja salasanalla tai kirjautua sisään olemassa olevalla tilillä
- palauttaa unohdetun salasanan (sähköpostilähetys puuttuu omasta backendista vielä, ks. [Supabasesta luopuminen](#-supabasesta-luopuminen-käynnissä))
- valita tai luoda lemmikin vasemman yläkulman **LEMMIKIT**-napin takaa
- valita lemmikille lajin (lisko, kissa, koira, papukaija, käärme, rotta, hamsteri tai muu)
- kutsua muita saman lemmikin hoitajia sähköpostiosoitteella yhteisiä merkintöjä varten (kutsu aktivoituu, kun kutsuttu kirjautuu samalla osoitteella)
- lisätä, muokata ja poistaa päivämerkintöjä
- merkitä hoitotapahtumia yhdellä painalluksella:
  - 💩 Uloste
  - 🦎 Takin vaihto (vain matelijat)
  - 🦴 Kalsium
  - 💊 Vitamiini
  - ☀️ Kalsium D3
  - ❄️ Lepo / Brumation (vain matelijat)
  - 💉 Lääkkeet (lääkkeen nimi ja annostus muistiin)
- seurata lajikohtaisia hoitotapahtumia (`care_flags`), esim.
  - 🐶 Koira: rokote, punkkilääke, madotus, hampaat, kynnet, tassuvaha, turkinhoito, ulkoilu
  - 🐱 Kissa: hiekkalaatikko, kynnet, karvapallon esto, rokote, madotus, hampaat
  - 🦜 Papukaija: sulkasato, nokka & kynnet, tuoreruoka, kalkkikivi, UV-valo, lentoaika, kylpy
  - 🐀🐹 Rotta / hamsteri: häkin siivous, virikkeet, hampaat (rotalla lisäksi kasvain- ja hengitystarkistus)
- lisätä veden määrän, painon, pituuden, ruuan, muistiinpanot ja kuvia (enintään 3 kpl / merkintä)
- selata merkintäkuvia lightbox-näkymässä
- suodattaa listaa tilojen perusteella (omalla otsikolla varustettu suodatinvalikko)
- nähdä painokäyrän ja lajikohtaiset tilastot (kuten brumaation tila matelijoille)
- ylläpitää lemmikkikohtaista ruokaopasta (lajikohtaiset pohjat oletusarvoisena vihjetekstinä + muokattava, jaettu teksti; tyhjä kunnes joku lisää sisältöä)
- tuottaa tulostettavan eläinlääkäriraportin valitulta aikaväliltä (mukana lajikohtaisten hoitotapahtumien yhteenveto)
- käyttää sovellusta offline-tilassa: viimeksi ladatut lemmikit ja merkinnät luetaan välimuistista ilman verkkoyhteyttä, ja yhteyden puuttuessa tehdyt muutokset jonotetaan ja synkronoidaan automaattisesti kun yhteys palautuu (tilasta kertova bannerivahvistus näytöllä)
- käyttää sovellusta PWA-muodossa (Progressive Web App) mobiililaitteilla, myös offline-käynnistyksen tukemana
- vaihtaa vaalean ja tumman teeman

---

## 🗺️ Sovelluksen toimintakaavio

```mermaid
flowchart LR
  %% Solmut
  A["👤 Käyttäjä avaa sovelluksen"] --> B{"🔐 Onko sessio olemassa?"}
  B -->|Ei| C["🪪 Login-näkymä"]
  C --> D["Oma API<br/>POST /auth/login"]
  C --> D2["Salasanan palautus<br/>POST /auth/reset-password"]
  D --> E["✅ Sessio aktiivinen<br/>JWT httpOnly-evästeessä"]
  D2 --> C
  B -->|Kyllä| E

  E --> V["🐾 LEMMIKIT-dialogi<br/>valitse tai luo lemmikki"]
  V --> W["GET/POST /pets<br/>+ POST /pet-memberships/claim"]
  W --> F

  E --> F["📥 Hae valitun lemmikin merkinnät<br/>GET /pets/:petId/entries"]
  F --> G["🏠 Päiväkirja-näkymä<br/>(Stats + Lista + Lomake)"]
  G --> H["➕ Lisää / ✏️ Muokkaa / 🗑️ Poista merkintä"]
  H --> I["💾 Oma API<br/>POST / PATCH / DELETE"]
  I --> F

  G --> J["🖼️ Lataa kuvia (max 3)"]
  J --> K["Supabase Storage<br/>entry_images<br/>(siirtyy omaan APIin, vaihe 5.3)"]
  K --> L["Tallenna image_paths merkintään"]
  L --> I

  G --> M["🧪 Suodata merkintöjä<br/>(uloste, lepo, vesi...)"]
  G --> N["📈 Tilastot ja trendit<br/>(lajikohtainen logiikka)"]

  G --> O["📄 Raportti-aikaväli"]
  O --> P["👁️ Esikatselu popup-ikkunassa"]
  P --> Q["🖨️ Tulosta / tallenna PDF"]

  E --> R["🥗 Ruokaopas (lajikohtainen)"]
  R --> S["GET/PUT /pets/:petId/food-guide<br/>jaettu sisältö"]

  E --> T["🎨 Teeman vaihto"]
  T --> U["localStorage (pp-theme)"]

  %% Värit
  classDef user fill:#FDE68A,stroke:#B45309,color:#7C2D12,stroke-width:2px;
  classDef auth fill:#DDD6FE,stroke:#6D28D9,color:#3B0764,stroke-width:2px;
  classDef data fill:#BFDBFE,stroke:#1D4ED8,color:#1E3A8A,stroke-width:2px;
  classDef ui fill:#BBF7D0,stroke:#15803D,color:#14532D,stroke-width:2px;
  classDef media fill:#FBCFE8,stroke:#BE185D,color:#831843,stroke-width:2px;
  classDef report fill:#FECACA,stroke:#B91C1C,color:#7F1D1D,stroke-width:2px;
  classDef settings fill:#FEF3C7,stroke:#D97706,color:#78350F,stroke-width:2px;
  classDef guide fill:#A7F3D0,stroke:#0F766E,color:#134E4A,stroke-width:2px;

  class A user;
  class B,C,D,D2,E auth;
  class F,I,S,W data;
  class G,H,M,N,V ui;
  class J,K,L media;
  class O,P,Q report;
  class T,U settings;
  class R guide;
```



Kaavio kuvaa pääpolun: kirjautuminen → lemmikin valinta tai luonti (lajin määritys) → datan haku → päiväkirjan käyttö (CRUD + kuvat + suodatus + statsit) → raportointi.

---

## 🛠 Teknologiat

- React 18
- TypeScript 5
- Vite 5 (PWA-tuki)
- Tailwind CSS 3
- Oma backend (`server/`) — Fastify 5 + Drizzle ORM + Postgres, JWT httpOnly-evästeessä, bcrypt
- Supabase (`@supabase/supabase-js`) — enää kuvat (Storage) ja realtime; auth ja data on siirretty omaan backendiin
- vite-plugin-pwa (Workbox) — PWA-shell ja offline-tuki
- idb (IndexedDB) — paikallinen välimuisti ja offline-outbox
- Vitest + Testing Library (yksikkö- ja integraatiotestit)
- Docker + Nginx (tuotantoajo)

---

## 🚀 Paikallinen kehitys

Sovellus tarvitsee tällä hetkellä **kaksi** taustapalvelua:

- **oma backend (`server/`)** — kirjautuminen sekä lemmikit, merkinnät ja
  ruokaopas. Tämä on pakollinen, ilman sitä sovellukseen ei voi kirjautua.
- **Supabase** — enää kuvien tallennus ja realtime-päivitykset. Nämä siirtyvät
  omaan backendiin vaiheissa 5.3 ja 5.4, minkä jälkeen Supabasea ei enää tarvita.

### 1) Käynnistä oma backend

Ks. tarkemmat ohjeet ja endpoint-lista [`server/README.md`](server/README.md).
Tarvitset paikallisen Postgresin.

```bash
cd server
cp .env.example .env   # täytä vähintään DATABASE_URL ja JWT_SECRET
npm install
npm run db:migrate
npm run dev            # http://localhost:3001
```

> **Huomio osoitteesta:** backendin `CORS_ORIGIN` (oletus
> `http://localhost:5173`) vertaillaan merkkijonona, ja istunto kulkee
> evästeessä. `http://127.0.0.1:5173` ja `http://localhost:5173` ovat eri
> origineja, joten avaa frontend samalla osoitteella kuin `CORS_ORIGIN` sanoo —
> muuten jokainen API-kutsu epäonnistuu CORS-virheeseen. Vaihtoehtoisesti
> aseta `CORS_ORIGIN` vastaamaan käyttämääsi osoitetta.

### 2) Käynnistä frontend

#### Vaihtoehto A: Hosted Supabase

##### 1) Asenna riippuvuudet

```bash
npm install
```

##### 2) Luo `.env` projektin juureen

```env
VITE_API_URL=http://localhost:3001
VITE_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_KEY
VITE_SUPABASE_IMAGE_BUCKET=entry_images
```

`VITE_API_URL` osoittaa omaan backendiin; ilman sitä kirjautumislomake on
poissa käytöstä. `VITE_SUPABASE_IMAGE_BUCKET` on valinnainen; oletus on
`entry_images`.

##### 3) Aja Supabase-migraatiot

```bash
supabase db push
```

Tai aja `supabase/migrations/`-kansion SQL:t Supabasen SQL Editorissa.

##### 4) Käynnistä kehityspalvelin

```bash
npm run dev
```

Sovellus on osoitteessa `http://localhost:5173` (tai Viten näyttämä portti) —
ks. yllä oleva huomio siitä, että osoitteen on vastattava backendin
`CORS_ORIGIN`-asetusta.

#### Vaihtoehto B: Paikallinen Supabase (Docker)

Tarvitset Dockerin ja [Supabase CLI:n](https://supabase.com/docs/guides/local-development/cli/getting-started).

##### 1) Asenna riippuvuudet

```bash
npm install
```

##### 2) Asenna Supabase CLI globaalisti

```bash
npm install -g supabase
```

##### 3) Käynnistä Docker Desktop

Varmista, että Docker Desktop on käynnissä ennen kuin jatkat.

##### 4) Käynnistä paikallinen Supabase-pino

```bash
supabase start
```

API: `http://127.0.0.1:54321` · Studio: `http://127.0.0.1:54323` · DB: portti `54322`

`supabase start` ajaa migraatiot ja `supabase/seed.sql`-tiedoston automaattisesti.

##### 5) Luo `.env` paikallisilla avaimilla

```env
VITE_API_URL=http://localhost:3001
VITE_SUPABASE_URL=http://127.0.0.1:54321
VITE_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_KEY
VITE_SUPABASE_IMAGE_BUCKET=entry_images
```

Paikalliset avaimet ovat deterministisiä. Tarkista ne tarvittaessa komennolla `supabase status`. Käynnistä `npm run dev` uudelleen `.env`-muutosten jälkeen (Vite lukee ympäristömuuttujat vain käynnistyksessä).

##### 6) Käynnistä kehityspalvelin

```bash
npm run dev -- --port 5173
```

Avaa `http://localhost:5173`, tai aseta backendin `CORS_ORIGIN` vastaamaan
käyttämääsi osoitetta.

### Käyttäjätili paikallisesti

Kirjautuminen kulkee nyt oman backendin kautta, joten luo tili sovelluksen
kirjautumisnäytöltä ("Ei vielä tiliä? Rekisteröidy"). Tili tallentuu backendin
omaan `users`-tauluun.

`supabase/seed.sql`-tiedoston testikäyttäjä (`tester@petponderings.test`)
luodaan Supabasen `auth.users`-tauluun, **eikä sillä voi enää kirjautua** —
oma backend ei käytä sitä taulua. Supabasen tietokannan saa silti nollattua
komennolla `supabase db reset`, ja backendin puolen taulut
komennolla `npm run db:migrate` hakemistossa `server/`.

---

## 📜 NPM-skriptit


| Komento              | Kuvaus                                                                 |
| -------------------- | ---------------------------------------------------------------------- |
| `npm run dev`        | Kehityspalvelin (Vite)                                                 |
| `npm run build`      | TypeScript-tarkistus (`tsc -b`) + tuotantobuild                        |
| `npm run preview`    | Tuotantobuildin esikatselu paikallisesti                               |
| `npm test`           | Vitest-testit (mockattu API-client, ei vaadi käynnissä olevaa backendia) |
| `npm run test:watch` | Vitest watch-tilassa                                                   |

Backendin omat testit ajetaan erikseen `server/`-hakemistossa (`npm test`);
ne vaativat paikallisen Postgresin, ks. [`server/README.md`](server/README.md).

---

## 📱 Responsiivinen käyttöliittymä ja PWA

- **PWA-tuki**: Sovellus voidaan asentaa "kotivalikkoon" useimmilla moderneilla selaimilla, tarjoten sovellusmaisen kokemuksen.
- **Lemmikkien hallinta**: Vasemman yläkulman **LEMMIKIT**-painike avaa hallinnan. Voit luoda uuden lemmikin, valita sen lajin ja kutsua jäseniä.
- **Lajikohtainen UI**: Käyttöliittymä mukautuu valitun lemmikin lajin mukaan (esim. matelijoille näytetään brumaatio- ja nahanluontikentät).
- **Mobiilikäyttö**: Alareunan näkymävaihdin helpottaa navigointia pienillä näytöillä.

---

## 🗄 Tietokanta

Sama skeema on nyt kahdessa paikassa: alkuperäiset
`supabase/migrations/*.sql` sekä niistä johdettu Drizzle-skeema
[`server/src/db/schema.ts`](server/src/db/schema.ts), jota oma backend käyttää.
Merkittävin ero on, että backendin oma `users`-taulu korvaa Supabasen
`auth.users`-taulun, joten alla olevat `references auth.users(id)` osoittavat
backendissa tuohon tauluun.

### public.pets

```sql
create table public.pets (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  species text not null default 'lizard', -- lizard, cat, dog, parrot, snake, rat, hamster, other
  created_by uuid references auth.users(id),
  created_at timestamptz default now()
);
```

### public.entries

```sql
create table public.entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  pet_id uuid references public.pets(id) on delete cascade,
  created_at timestamptz not null default now(),
  date date not null,
  food text,
  water numeric default 0 not null,
  weight numeric,
  length numeric,
  mood text,
  notes text,
  image_paths text[] not null default '{}',
  "hasPooped" boolean default false not null,
  "isShedding" boolean default false not null, -- vain matelijat
  "calciumGiven" boolean default false not null,
  "vitaminGiven" boolean default false not null,
  "calciumD3Given" boolean default false not null,
  is_brumating boolean default false not null, -- vain matelijat
  "medicationGiven" boolean default false not null,
  "medicationName" text,
  "medicationDosage" text,
  care_flags jsonb not null default '{}', -- lajikohtaiset hoitomerkinnät, ks. SPECIES_CARE_CATEGORIES
  constraint entries_image_paths_max_3 check (coalesce(cardinality(image_paths), 0) <= 3)
);
```

### Migraatiot tässä repossa

`supabase/migrations/` sisältää valmiit migraatiot (ajojärjestyksessä):


| Tiedosto                                              | Kuvaus                                       |
| ----------------------------------------------------- | -------------------------------------------- |
| `20260403100000_create_entries_base_table.sql`        | Perus `entries`-taulu tyhjälle tietokannalle |
| ...                                                   | (Aiemmat kenttä- ja taululisäykset)          |
| `20260602124500_add_shared_pets_and_pet_scoped_entries.sql` | Jaetut lemmikit ja pet_id              |
| `20260603140000_entries_image_paths_array.sql`        | Useat kuvat (`image_paths`, max 3)           |
| `20260616185000_scope_food_guide_to_pets.sql`         | Ruokaopas lemmikkikohtaiseksi                |
| `20260628203500_add_pet_species.sql`                  | Lemmikkilajit ja päivitetty luonti-RPC       |
| `20260715170000_add_entries_medication_columns.sql`   | Lääkityksen seuranta (`medicationGiven` jne.)|
| `20260727120000_add_entries_care_flags.sql`           | Lajikohtaiset hoitomerkinnät (`care_flags`)  |

---

## 🧪 Testaus

```bash
npm test
```

Frontendin testit käyttävät mockattua API-clientia (`src/test/createApiClientMock.ts`);
Supabase-mockia (`src/test/createSupabaseMock.ts`) tarvitaan enää kuville ja
realtimelle. Kumpikaan ei vaadi käynnissä olevaa backendia.

Backendin testit ajetaan erikseen ja vaativat paikallisen Postgresin:

```bash
cd server && npm test
```

---

## 🔄 Supabasesta luopuminen (käynnissä)

Projektissa on käynnissä siirtymä Supabasesta omaan Node.js-backendiin. Katso
koko suunnitelma tiedostosta [`docs/SUPABASE_MIGRATION_PLAN.md`](docs/SUPABASE_MIGRATION_PLAN.md).

Oma backend (`server/`) on Fastify + TypeScript + Drizzle ORM + Postgres,
JWT httpOnly-evästeessä ja bcrypt-salasanat.

| Vaihe | Sisältö | Tila |
| ----- | ------- | ---- |
| 1 | Backend-skeleton, DB-yhteys, auth | ✅ Valmis |
| 2 | Entries/pets/food_guide-CRUD + oikeustarkistukset | ✅ Valmis |
| 3 | Kuvien tallennus (Storage-korvaaja) | ✅ Backend valmis |
| 4 | Realtime (WebSocket) | 🔄 Backend valmis, frontend kesken |
| 5.1 | Frontendin auth-kutsut omaan APIin | ✅ Valmis |
| 5.2 | Frontendin data-kutsut omaan APIin | ✅ Valmis |
| 5.3–5.6 | Kuvat, realtime, offline-synkan loput, Supabasen poisto | ⏳ Kesken |
| 6 | Deploy ja migraatiot | ⏳ Aloittamatta |

Frontend käyttää siis jo omaa backendia kirjautumiseen sekä lemmikkien,
merkintöjen ja ruokaoppaan hakuun ja tallennukseen. Supabasea tarvitaan enää
kuvien tallennukseen (vaihe 5.3) ja realtime-päivityksiin (vaihe 5.4), joten
`@supabase/supabase-js` on yhä riippuvuutena.

Kaksi tunnettua puutetta siirtymän aikana:

- **Sähköpostilähetystä ei ole vielä toteutettu** omaan backendiin. Lemmikkikutsu
  ei siis lähetä sähköpostia — kutsuttu näkee lemmikin kirjautumalla samalla
  osoitteella, jolloin `POST /pet-memberships/claim` liittää odottavan
  jäsenyyden tiliin. Salasanan palautus toimii samasta syystä vain, jos tokenin
  saa muuta kautta (`EXPOSE_PASSWORD_RESET_TOKEN` on tarkoitettu vain
  kehitykseen ja testeihin).
- **Kuvat ja realtime nojaavat yhä Supabaseen**, joten täysin toimiva
  kehitysympäristö tarvitsee molemmat taustapalvelut.

Katso tarkka vaihekohtainen tilanne
[`docs/SUPABASE_MIGRATION_PLAN.md`](docs/SUPABASE_MIGRATION_PLAN.md)
-tiedostosta ja backendin käyttöohjeet sekä endpoint-lista
[`server/README.md`](server/README.md)-tiedostosta.

---

## 🐳 Docker-julkaisu

```bash
docker build \
  --build-arg VITE_API_URL=https://api.example.com \
  --build-arg VITE_SUPABASE_URL=https://xxx.supabase.co \
  --build-arg VITE_SUPABASE_ANON_KEY=your_anon_key \
  -t pet-ponderings .
```

Tämä `Dockerfile` rakentaa vain frontendin. Oma backend (`server/`) tarvitsee
oman ajoympäristönsä Postgresin kanssa; `docker-compose.yml`-kokonaisuus
(postgres + backend + nginx) tehdään migraation vaiheessa 6.

`VITE_API_URL` leivotaan buildiin, joten se on annettava build-argumenttina —
ajonaikainen ympäristömuuttuja ei enää vaikuta valmiiseen bundleen.

---

## 📜 Lisenssi

Tämä projekti on lisensoitu [MIT-lisenssillä](LICENSE).
