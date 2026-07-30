# Pet Ponderings 🐾

> Sydämellinen ja monipuolinen päiväkirja kaikille lemmikeillesi: syöminen, paino, terveys ja tärkeät hetket samassa näkymässä.

---

## 🐾 Mikä tämä on?

**Pet Ponderings** on React + TypeScript -sovellus, jolla seurataan lemmikkien arkea päiväkohtaisesti. Sovellus on suunniteltu tukemaan useita eri eläinlajeja, tarjoten lajikohtaisia ominaisuuksia ja seurantaa.

Sovelluksessa voi:

- luoda tilin itse sähköpostilla ja salasanalla (rekisteröityminen sähköpostivahvistuksella) tai kirjautua sisään olemassa olevalla tilillä
- palauttaa unohdetun salasanan sähköpostilinkillä
- valita tai luoda lemmikin vasemman yläkulman **LEMMIKIT**-napin takaa
- valita lemmikille lajin (lisko, kissa, koira, papukaija, käärme, rotta, hamsteri tai muu)
- kutsua saman lemmikin omistajia sähköpostilla yhteisiä merkintöjä varten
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
  C --> D["Supabase Auth<br/>signInWithPassword"]
  C --> D2["Salasanan palautus<br/>resetPasswordForEmail"]
  D --> E["✅ Sessio aktiivinen"]
  D2 --> C
  B -->|Kyllä| E

  E --> V["🐾 LEMMIKIT-dialogi<br/>valitse tai luo lemmikki"]
  V --> W["pets (species) + pet_members<br/>jäsenyydet ja kutsut"]
  W --> F

  E --> F["📥 Hae valitun lemmikin merkinnät<br/>public.entries"]
  F --> G["🏠 Päiväkirja-näkymä<br/>(Stats + Lista + Lomake)"]
  G --> H["➕ Lisää / ✏️ Muokkaa / 🗑️ Poista merkintä"]
  H --> I["💾 Supabase DB<br/>insert / update / delete"]
  I --> F

  G --> J["🖼️ Lataa kuvia (max 3)"]
  J --> K["Supabase Storage<br/>entry_images"]
  K --> L["Tallenna image_paths merkintään"]
  L --> I

  G --> M["🧪 Suodata merkintöjä<br/>(uloste, lepo, vesi...)"]
  G --> N["📈 Tilastot ja trendit<br/>(lajikohtainen logiikka)"]

  G --> O["📄 Raportti-aikaväli"]
  O --> P["👁️ Esikatselu popup-ikkunassa"]
  P --> Q["🖨️ Tulosta / tallenna PDF"]

  E --> R["🥗 Ruokaopas (lajikohtainen)"]
  R --> S["food_guide-taulu<br/>pet_id + jaettu sisältö"]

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
- Supabase (`@supabase/supabase-js`) — Auth, Postgres, Storage, Realtime
- vite-plugin-pwa (Workbox) — PWA-shell ja offline-tuki
- idb (IndexedDB) — paikallinen välimuisti ja offline-outbox
- Vitest + Testing Library (yksikkö- ja integraatiotestit)
- Docker + Nginx (tuotantoajo)

---

## 🚀 Paikallinen kehitys

### Vaihtoehto A: Hosted Supabase

#### 1) Asenna riippuvuudet

```bash
npm install
```

#### 2) Luo `.env` projektin juureen

```env
VITE_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_KEY
VITE_SUPABASE_IMAGE_BUCKET=entry_images
```

`VITE_SUPABASE_IMAGE_BUCKET` on valinnainen; oletus on `entry_images`.

#### 3) Aja migraatiot

```bash
supabase db push
```

Tai aja `supabase/migrations/`-kansion SQL:t Supabasen SQL Editorissa.

#### 4) Käynnistä kehityspalvelin

```bash
npm run dev
```

Sovellus on osoitteessa `http://127.0.0.1:5173` (tai Viten näyttämä portti).

### Vaihtoehto B: Paikallinen Supabase (Docker)

Tarvitset Dockerin ja [Supabase CLI:n](https://supabase.com/docs/guides/local-development/cli/getting-started).

#### 1) Asenna riippuvuudet

```bash
npm install
```

#### 2) Asenna Supabase CLI globaalisti

```bash
npm install -g supabase
```

#### 3) Käynnistä Docker Desktop

Varmista, että Docker Desktop on käynnissä ennen kuin jatkat.

#### 4) Käynnistä paikallinen Supabase-pino

```bash
supabase start
```

API: `http://127.0.0.1:54321` · Studio: `http://127.0.0.1:54323` · DB: portti `54322`

`supabase start` ajaa migraatiot ja `supabase/seed.sql`-tiedoston automaattisesti.

#### 5) Luo `.env` paikallisilla avaimilla

```env
VITE_SUPABASE_URL=http://127.0.0.1:54321
VITE_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_KEY
VITE_SUPABASE_IMAGE_BUCKET=entry_images
```

Paikalliset avaimet ovat deterministisiä. Tarkista ne tarvittaessa komennolla `supabase status`. Käynnistä `npm run dev` uudelleen `.env`-muutosten jälkeen (Vite lukee ympäristömuuttujat vain käynnistyksessä).

#### 6) Käynnistä kehityspalvelin

```bash
npm run dev -- --host 127.0.0.1 --port 5173
```

#### Paikallinen testikäyttäjä

Kirjautumisnäytöllä voi rekisteröityä itse ("Ei vielä tiliä? Rekisteröidy"), mutta seed-tiedosto luo lisäksi valmiin testikäyttäjän nopeaa aloitusta varten:

- Sähköposti: `tester@petponderings.test`
- Salasana: `test-123`

Tyhjennä tietokanta ja aja migraatiot + seed uudelleen:

```bash
supabase db reset
```

---

## 📜 NPM-skriptit


| Komento              | Kuvaus                                                                 |
| -------------------- | ---------------------------------------------------------------------- |
| `npm run dev`        | Kehityspalvelin (Vite)                                                 |
| `npm run build`      | TypeScript-tarkistus (`tsc -b`) + tuotantobuild                        |
| `npm run preview`    | Tuotantobuildin esikatselu paikallisesti                               |
| `npm test`           | Vitest-testit (mockattu Supabase, ei vaadi käynnissä olevaa backendia) |
| `npm run test:watch` | Vitest watch-tilassa                                                   |

---

## 📱 Responsiivinen käyttöliittymä ja PWA

- **PWA-tuki**: Sovellus voidaan asentaa "kotivalikkoon" useimmilla moderneilla selaimilla, tarjoten sovellusmaisen kokemuksen.
- **Lemmikkien hallinta**: Vasemman yläkulman **LEMMIKIT**-painike avaa hallinnan. Voit luoda uuden lemmikin, valita sen lajin ja kutsua jäseniä.
- **Lajikohtainen UI**: Käyttöliittymä mukautuu valitun lemmikin lajin mukaan (esim. matelijoille näytetään brumaatio- ja nahanluontikentät).
- **Mobiilikäyttö**: Alareunan näkymävaihdin helpottaa navigointia pienillä näytöillä.

---

## 🗄 Tietokanta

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

Testit käyttävät mockattua Supabase-clientia.

---

## 🔄 Supabasesta luopuminen (käynnissä)

Projektissa on käynnissä siirtymä Supabasesta omaan Node.js-backendiin. Katso
koko suunnitelma tiedostosta [`docs/SUPABASE_MIGRATION_PLAN.md`](docs/SUPABASE_MIGRATION_PLAN.md).

Nykytila: **vaiheet 1–2 on toteutettu** `server/`-hakemistoon (Fastify +
TypeScript + Drizzle ORM + Postgres, JWT httpOnly-eväste, bcrypt) —
backend-skeleton, DB-yhteys ja auth (vaihe 1) sekä entries/pets/food_guide
-CRUD ja pet-jäsenyyteen perustuvat oikeustarkistukset (vaihe 2). Backend ei
ole vielä kytketty frontendiin — sovellus käyttää edelleen Supabasea
normaalisti. Vaiheet 3–6 (kuvien tallennus, realtime, frontendin siirto,
deploy) ovat vielä tekemättä. Katso tarkka vaihekohtainen tilanne
[`docs/SUPABASE_MIGRATION_PLAN.md`](docs/SUPABASE_MIGRATION_PLAN.md)
-tiedoston tilannekatsauksesta, ja käyttöohjeet
[`server/README.md`](server/README.md)-tiedostosta.

---

## 🐳 Docker-julkaisu

```bash
docker build \
  --build-arg VITE_SUPABASE_URL=https://xxx.supabase.co \
  --build-arg VITE_SUPABASE_ANON_KEY=your_anon_key \
  -t pet-ponderings .
```

---

## 📜 Lisenssi

Tämä projekti on lisensoitu [MIT-lisenssillä](LICENSE).
