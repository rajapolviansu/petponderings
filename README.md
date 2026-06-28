# Aamos 🦎

> Liskomaisen sulava päiväkirja parta-agamalle: syöminen, juominen, paino, pituus, lepo ja hoitotapahtumat samassa näkymässä.

---

## 🌵 Mikä tämä on?

**Aamos** on React + TypeScript -sovellus, jolla seurataan agaman arkea päiväkohtaisesti.

Sovelluksessa voi:

- kirjautua sisään sähköpostilla ja salasanalla (Supabase Auth)
- palauttaa unohdetun salasanan sähköpostilinkillä
- valita tai luoda lemmikin vasemman yläkulman **LEMMIKIT**-napin takaa
- kutsua saman lemmikin omistajia sähköpostilla yhteisiä merkintöjä varten
- lisätä, muokata ja poistaa päivämerkintöjä
- merkitä hoitotilat yhdellä painalluksella:
  - 💩 Uloste
  - 🦎 Takin vaihto
  - 🦴 Kalsium
  - 💊 Vitamiini
  - ☀️ Kalsium D3
  - ❄️ Lepo (brumaatio)
- lisätä veden määrän, painon, pituuden, ruuan, muistiinpanot ja kuvia (enintään 3 kpl / merkintä)
- selata merkintäkuvia lightbox-näkymässä
- suodattaa listaa tilojen perusteella
- nähdä painokäyrän ja suoliston/brumaation tilannekatsauksen
- ylläpitää lemmikkikohtaista ruokaopasta (muokattava teksti + valmis muistilista; jaettu lemmikin jäsenille)
- tuottaa tulostettavan eläinlääkäriraportin valitulta aikaväliltä
- avata raportin esikatselun erilliseen ikkunaan ennen tulostusta/PDF-tallennusta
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
  V --> W["pets + pet_members<br/>jäsenyydet ja kutsut"]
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

  G --> M["🧪 Suodata merkintöjä<br/>(uloste, takinvaihto, vesi, lepo...)"]
  G --> N["📈 Tilastot ja trendit"]

  G --> O["📄 Raportti-aikaväli"]
  O --> P["👁️ Esikatselu popup-ikkunassa"]
  P --> Q["🖨️ Tulosta / tallenna PDF"]

  E --> R["🥗 Ruokaopas (lemmikkikohtainen)"]
  R --> S["food_guide-taulu<br/>pet_id + jaettu sisältö"]

  E --> T["🎨 Teeman vaihto"]
  T --> U["localStorage (aamos-theme)"]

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



Kaavio kuvaa pääpolun: kirjautuminen → lemmikin valinta tai luonti → datan haku → päiväkirjan käyttö (CRUD + kuvat + suodatus + statsit) → raportointi, sekä erilliset ruokaopas- ja teema-asetusten virrat.

---

## 🛠 Teknologiat

- React 18
- TypeScript 5
- Vite 5
- Tailwind CSS 3
- Supabase (`@supabase/supabase-js`) — Auth, Postgres, Storage, Realtime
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
VITE_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZS1kZW1vIiwicm9sZSI6ImFub24iLCJleHAiOjE5ODM4MTI5OTZ9.CRXP1A7WOeoJeXxjNni43kdQwgnWNReilDMblYTn_I0
VITE_SUPABASE_IMAGE_BUCKET=entry_images
```

Paikalliset avaimet ovat deterministisiä. Tarkista ne tarvittaessa komennolla `supabase status`. Käynnistä `npm run dev` uudelleen `.env`-muutosten jälkeen (Vite lukee ympäristömuuttujat vain käynnistyksessä).

#### 6) Käynnistä kehityspalvelin

```bash
npm run dev -- --host 127.0.0.1 --port 5173
```

#### Paikallinen testikäyttäjä

Seed-tiedosto luo valmiin käyttäjän (sovelluksessa ei ole rekisteröitymisnäkymää):

- Sähköposti: `tester@aamos.test`
- Salasana: `aamos-test-123`

Tyhjennä tietokanta ja aja migraatiot + seed uudelleen:

```bash
supabase db reset
```

> **Huom.** `supabase/seed.sql` on vain paikalliseen kehitykseen. Se myöntää `anon`/`authenticated`-rooleille tarvittavat oikeudet (hosted Supabase tekee tämän automaattisesti), luo `entry_images`-bucketin ja testikäyttäjän.

#### 7) Vianmääritys

- Jos `supabase` komentoa ei tunnisteta, varmista että Supabase CLI on asennettu globaalisti.
- Jos Docker ei vastaa, käynnistä Docker Desktop ja yritä uudelleen.
- Jos portti `54321` tai `54323` on varattu, vapauta portti tai käytä eri porttia.
- Jos migraatiot eivät ajaudu, tarkista että `supabase/migrations/` -kansiossa on kaikki tarvittavat migraatiotiedostot.

---

## 📜 NPM-skriptit


| Komento              | Kuvaus                                                                 |
| -------------------- | ---------------------------------------------------------------------- |
| `npm run dev`        | Kehityspalvelin (Vite)                                                 |
| `npm run build`      | TypeScript-tarkistus (`tsc -b`) + tuotantobuild                        |
| `npm run preview`    | Tuotantobuildin esikatselu paikallisesti                               |
| `npm test`           | Vitest-testit (mockattu Supabase, ei vaadi käynnissä olevaa backendia) |
| `npm run test:watch` | Vitest watch-tilassa                                                   |


Repossa ei ole erillistä lint-skriptiä; `npm run build` toimii tyyppitarkistuksen porttina.

---

## 📱 Responsiivinen käyttöliittymä

- Kirjautuneen käyttäjän näkymässä vasemman yläkulman **LEMMIKIT**-painike avaa lemmikkien hallinnan dialogina.
- Dialogissa voi vaihtaa aktiivista lemmikkiä tai luoda uuden yhteisen lemmikin ja kutsua muita omistajia sähköpostilla.
- Ruokaopas on sidottu aktiiviseen lemmikkiin ja jaetaan lemmikin jäsenten kesken.
- **Mobile + tablet + kapeampi desktop (`< lg`)**:
  - hieman leveämpi mobiilisisältö (pienemmät sivumarginaalit)
  - alareunan näkymävaihdin: `Päiväkirja` / `Ruokaopas`
  - jos aktiivista lemmikkiä ei ole, alareunan `Luo lemmikki` avaa saman lemmikkidialogin
  - ruokaopas avataan omaksi näkymäksi vaihtimesta
- **Iso desktop (`>= lg`)**:
  - päiväkirja näkyy pääsisältönä
  - ruokaopas näkyy samalla sivulla päiväkirjan alapuolella

## 🖨 Raportin esikatselu ja tulostus

- Valitse raportin aikaväli kohdassa **Tulostettava raportti**.
- Paina **Avaa esikatselu** avataksesi raportin erilliseen selainikkunaan.
- Paina **Tulosta / tallenna PDF** avataksesi tulostusdialogin esikatseluikkunasta.
- Jos esikatselu ei avaudu, tarkista selaimen ponnahdusikkuna-asetukset.

---

## 🧩 Supabase-asetukset

### Auth

Sovellus käyttää Supabase Authia (sähköposti + salasana). Rekisteröitymisnäkymää ei ole — käyttäjät luodaan Supabasen kautta tai paikallisessa kehityksessä seed-tiedostolla. Salasanan palautus toimii `resetPasswordForEmail`-kutsulla.

### Storage

Kuvat tallennetaan bucketiin, jonka nimi tulee muuttujasta:

- `VITE_SUPABASE_IMAGE_BUCKET` (oletus `entry_images`)

Varmista, että:

- bucket on olemassa
- käyttäjillä on tarvittavat upload/read-oikeudet (RLS-policyt kuvien lukemiseen/muokkaamiseen lemmikin jäsenyyden perusteella)

Jos näet virheen **Bucket not found**, bucketin nimi ei täsmää.

---

## 🗄 Tietokanta

Sovellus lukee ja kirjoittaa päiväkirjamerkintöjä `public.entries`-tauluun valitun lemmikin perusteella. Lemmikit ja yhteisomistajat tallennetaan tauluihin `public.pets` ja `public.pet_members`. Ruokaopas on `public.food_guide`-taulussa lemmikkikohtaisena (`pet_id`).

### Nykyinen entries-skeema (migraatioiden jälkeen)

```sql
create table if not exists public.entries (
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
  "isShedding" boolean default false not null,
  "calciumGiven" boolean default false not null,
  "vitaminGiven" boolean default false not null,
  "calciumD3Given" boolean default false not null,
  is_brumating boolean default false not null,
  constraint entries_image_paths_max_3 check (coalesce(cardinality(image_paths), 0) <= 3)
);
```

> Vanha `image_path`-sarake on korvattu `image_paths`-taulukolla (enintään 3 polkua per merkintä).

### Yhteiset lemmikit

Yhteiskäyttö tarvitsee lisäksi:

- `public.pets` — lemmikin perustiedot ja luoja
- `public.pet_members` — lemmikin käyttäjä- ja sähköpostipohjaiset jäsenyydet (roolit: `owner`, `editor`, `viewer`)
- `public.create_pet_with_memberships(...)` — RPC uuden lemmikin ja kutsuttujen omistajien luontiin
- `public.claim_pet_memberships_for_current_user()` — RPC, joka liittää kirjautuneen käyttäjän häntä vastaaviin sähköpostikutsuihin

Sovellus kuuntelee reaaliaikaisesti `pets`-, `pet_members`- ja `food_guide`-muutoksia, jotta jaetut lemmikit, kutsut ja ruokaopas päivittyvät käyttöliittymään.

### Ruokaopas

```sql
-- food_guide (migraatioiden jälkeen)
-- pet_id: yksi opas per lemmikki, jaettu jäsenille
-- content: vapaa teksti
-- food_lists: jsonb-muistilistat
```

### Migraatiot tässä repossa

`supabase/migrations/` sisältää valmiit migraatiot (ajojärjestyksessä):


| Tiedosto                                                             | Kuvaus                                       |
| -------------------------------------------------------------------- | -------------------------------------------- |
| `20260403100000_create_entries_base_table.sql`                       | Perus `entries`-taulu tyhjälle tietokannalle |
| `20260403112000_ensure_entries_image_path.sql`                       | Kuvapolku-sarake (myöhemmin korvattu)        |
| `20260404100000_ensure_entries_water_column.sql`                     | Veden määrä -sarake                          |
| `20260404103000_add_entries_vitamin_and_calcium_d3_columns.sql`      | Vitamiini- ja D3-sarakkeet                   |
| `20260406100000_create_food_guide_table.sql`                         | Ruokaopas-taulu                              |
| `20260406231000_add_food_guide_food_lists_column.sql`                | Ruokalistat (jsonb)                          |
| `20260410110000_isolate_entries_per_user.sql`                        | Käyttäjäkohtainen eristys                    |
| `20260410123000_restore_archived_entries_for_authenticated_user.sql` | Arkistoitujen merkintöjen palautus           |
| `20260410133000_drop_entries_legacy_artifacts.sql`                   | Vanhojen artefaktien siivous                 |
| `20260411120000_allow_global_entry_access_for_specific_users.sql`    | Rajattu globaali lukuoikeus                  |
| `20260602124500_add_shared_pets_and_pet_scoped_entries.sql`          | Jaetut lemmikit ja pet_id                    |
| `20260602133600_ensure_create_pet_with_memberships_rpc.sql`          | Lemmikin luonti-RPC                          |
| `20260602140700_enable_shared_pet_realtime.sql`                      | Realtime jaetuille lemmikeille               |
| `20260603120000_add_entries_created_at.sql`                          | `created_at`-aikaleima                       |
| `20260603140000_entries_image_paths_array.sql`                       | Useat kuvat (`image_paths`, max 3)           |
| `20260616185000_scope_food_guide_to_pets.sql`                        | Ruokaopas lemmikkikohtaiseksi                |


> Älä poista `20260403100000_create_entries_base_table.sql`-migraatiota — myöhemmät migraatiot olettavat, että perustaabelu on olemassa tai luodaan sillä.

---

## 🔐 RLS ja policyt

Ota käyttöön **Row Level Security** ainakin `entries`-, `pets`-, `pet_members`- ja `food_guide`-tauluihin.

`entries`-tauluun tarvitaan policyt, jotka sallivat lemmikin hyväksytylle jäsenelle tarvittavat operaatiot:

- `select` — kaikki jäsenet
- `insert` / `update` / `delete` — `owner`- ja `editor`-roolit

`pets`- ja `pet_members`-tauluissa jäsenen pitää voida lukea omien lemmikkiensä tiedot, ja omistajan pitää voida hallita lemmikkiä sekä kutsuttuja jäseniä.

`food_guide`-taulussa lemmikin jäsenen pitää voida:

- lukea lemmikin ruokaopas
- lisätä/päivittää/poistaa ruokaopas (`owner`/`editor`)

Sovellus olettaa, että käyttäjä näkee vain niiden lemmikkien merkinnät ja ruokaoppaat, joiden hyväksytty jäsen hän on.

## 🧪 Testaus

### Automaattiset testit

```bash
npm test
```

Testit käyttävät mockattua Supabase-clientia, joten backendin ei tarvitse olla käynnissä.

### Testaajan "puhdas pöytä" -käyttö (hosted)

Jos haluat, että testaaja aloittaa aina ilman muiden dataa:

1. Luo testaajalle oma Supabase-käyttäjä (oma sähköposti + salasana).
2. Aja kaikki migraatiot vähintään versioon `20260616185000_scope_food_guide_to_pets.sql` asti.
3. Varmista, että `entries`-, `pets`- ja `pet_members`-taulujen RLS-policyt rajaavat datan lemmikin jäsenyyden mukaan.
4. Testaa kirjautumalla testaajatilille: näkymässä ei pidä olla lemmikkejä tai merkintöjä, ellei käyttäjä ole luonut lemmikkiä tai saanut kutsua siihen.

Näin jokainen käyttäjä (myös testaaja) näkee vain omat tai hänelle jaetut lemmikit ja niiden merkinnät.

---

## 🐳 Docker-julkaisu

Buildissä Vite tarvitsee Supabase-ympäristömuuttujat build-arguina.
`Dockerfile` siirtää ne `ARG` → `ENV` muodossa buildivaiheeseen.

Esimerkki:

```bash
docker build \
  --build-arg VITE_SUPABASE_URL=https://xxx.supabase.co \
  --build-arg VITE_SUPABASE_ANON_KEY=your_anon_key \
  --build-arg VITE_SUPABASE_IMAGE_BUCKET=entry_images \
  -t agama-tracker .
```

Käynnistys:

```bash
docker run --rm -p 8080:80 agama-tracker
```

---

## 🦎 Projektirakenne

```text
.
├── Dockerfile
├── nginx.conf
├── package.json
├── supabase/
│   ├── config.toml
│   ├── seed.sql              # vain paikallinen kehitys
│   └── migrations/
├── src/
│   ├── App.tsx
│   ├── App.integration.test.tsx
│   ├── main.tsx
│   ├── styles.css
│   ├── supabaseClient.ts
│   ├── types.ts
│   ├── components/
│   │   ├── BrumationStats.tsx
│   │   ├── EntryForm.tsx
│   │   ├── EntryImages.tsx
│   │   ├── EntryList.tsx
│   │   ├── FoodGuide.tsx
│   │   ├── FoodGuide.test.tsx
│   │   ├── ImageLightbox.tsx
│   │   ├── Login.tsx
│   │   ├── PetManager.tsx
│   │   ├── PrintableReport.tsx
│   │   └── Stats.tsx
│   ├── test/
│   │   ├── createSupabaseMock.ts
│   │   ├── setup.ts
│   │   └── supabaseClient.mock.ts
│   └── utils/
│       ├── entryImages.ts
│       └── resolveStorageImageUrl.ts
└── README.md
```

---

## 📞 Tuki ja vianmääritys

### Yleisiä ongelmia ja ratkaisuja

1. **`supabase` komentoa ei tunnisteta**
   - Ratkaisu: Asenna Supabase CLI globaalisti:
     ```bash
     npm install -g supabase
     ```
   - Varmista, että Node.js ja npm ovat asennettuna.

2. **Docker ei vastaa**
   - Ratkaisu: Varmista, että Docker Desktop on käynnissä.
   - Käynnistä Docker Desktop ja yritä uudelleen.

3. **Portti `54321` tai `54323` on varattu**
   - Ratkaisu: Vapauta portti tai käytä eri porttia.
   - Tarkista, että mikään muu sovellus ei käytä näitä portteja.

4. **Migraatiot eivät ajaudu**
   - Ratkaisu: Tarkista, että `supabase/migrations/` -kansiossa on kaikki tarvittavat migraatiotiedostot.
   - Aja `supabase db reset` tyhjentääksesi tietokannan ja ajaaksesi migraatiot uudelleen.

5. **Kuvat eivät lataudu**
   - Ratkaisu: Tarkista, että `VITE_SUPABASE_IMAGE_BUCKET` on asetettu oikein `.env`-tiedostossa.
   - Varmista, että bucket on olemassa Supabase Studio -käyttöliittymässä.

### Hyödyllisiä komentoja

- **Tarkista Supabase-pinon tila**:
  ```bash
  supabase status
  ```

- **Lopeta Supabase-pino**:
  ```bash
  supabase stop
  ```

- **Poista Supabase-kontit**:
  ```bash
  supabase stop --remove-orphans
  ```

- **Avaa Supabase Studio**:
  ```bash
  supabase studio
  ```

---

## 💚 Pieni liskomainen muistilista

- Pidä `.env` kunnossa ennen devin käynnistystä.
- Aja migraatiot ennen kuin testaat uusia kenttiä.
- Paikallisessa kehityksessä käytä `supabase db reset` puhtaaseen tilaan.
- Varmista Storage-policyt ennen kuvalatauksia.
- Jos jokin tuntuu kylmältä ja hitaalta, tarkista ensin RLS ja bucketin nimi.

---

## 📜 Lisenssi

Tämä projekti on lisensoitu [MIT-lisenssillä](LICENSE).

