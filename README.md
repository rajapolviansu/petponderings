# Aamos Loki 🦎

> Liskomaisen sulava päiväkirja parta-agamalle: syöminen, juominen, paino, pituus, lepo ja hoitotapahtumat samassa näkymässä.

---

## 🌵 Mikä tämä on?

**Aamos Loki** on React + TypeScript -sovellus, jolla seurataan agaman arkea päiväkohtaisesti.

Sovelluksessa voi:
- kirjautua sisään sähköpostilla ja salasanalla (Supabase Auth)
- lisätä, muokata ja poistaa päivämerkintöjä
- merkitä hoitotilat yhdellä painalluksella:
  - 💩 Uloste
  - 🦎 Takin vaihto
  - 🦴 Kalsium
  - 💊 Vitamiini
  - ☀️ Kalsium D3
  - ❄️ Lepo (brumaatio)
- lisätä veden määrän, painon, pituuden, ruuan, muistiinpanot ja kuvan
- suodattaa listaa tilojen perusteella
- nähdä painokäyrän ja suoliston/brumaation tilannekatsauksen
- ylläpitää käyttäjäkohtaista ruokaopasta (muokattava teksti + valmis muistilista)
- tuottaa tulostettavan eläinlääkäriraportin valitulta aikaväliltä
- avata raportin esikatselun erilliseen ikkunaan ennen tulostusta/PDF-tallennusta

---

## 🗺️ Sovelluksen toimintakaavio

```mermaid
flowchart LR
  %% Solmut
  A["👤 Käyttäjä avaa sovelluksen"] --> B{"🔐 Onko sessio olemassa?"}
  B -->|Ei| C["🪪 Login-näkymä"]
  C --> D["Supabase Auth<br/>signInWithPassword"]
  D --> E["✅ Sessio aktiivinen"]
  B -->|Kyllä| E

  E --> F["📥 Hae merkinnät<br/>public.entries"]
  F --> G["🏠 Päiväkirja-näkymä<br/>(Stats + Lista + Lomake)"]
  G --> H["➕ Lisää / ✏️ Muokkaa / 🗑️ Poista merkintä"]
  H --> I["💾 Supabase DB<br/>insert / update / delete"]
  I --> F

  G --> J["🖼️ Lataa kuva"]
  J --> K["Supabase Storage<br/>entry_images"]
  K --> L["Tallenna image_path merkintään"]
  L --> I

  G --> M["🧪 Suodata merkintöjä<br/>(uloste, takinvaihto, vesi, lepo...)"]
  G --> N["📈 Tilastot ja trendit"]

  G --> O["📄 Raportti-aikaväli"]
  O --> P["👁️ Esikatselu popup-ikkunassa"]
  P --> Q["🖨️ Tulosta / tallenna PDF"]

  E --> R["🥗 Ruokaopas"]
  R --> S["food_guide-taulu<br/>käyttäjäkohtainen sisältö"]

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
  class B,C,D,E auth;
  class F,I,S data;
  class G,H,M,N ui;
  class J,K,L media;
  class O,P,Q report;
  class T,U settings;
  class R guide;
```

Kaavio kuvaa pääpolun: kirjautuminen -> datan haku -> päiväkirjan käyttö (CRUD + kuvat + suodatus + statsit) -> raportointi, sekä erilliset ruokaopas- ja teema-asetusten virrat.

---

## 🛠 Teknologiat

- React 18
- TypeScript 5
- Vite 5
- Tailwind CSS 3
- Supabase (`@supabase/supabase-js`)
- Docker + Nginx (tuotantoajo)

---

## 🚀 Paikallinen kehitys

### 1) Asenna riippuvuudet

```bash
npm install
```

### 2) Luo `.env` projektin juureen

```env
VITE_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_KEY
VITE_SUPABASE_IMAGE_BUCKET=entry_images
```

`VITE_SUPABASE_IMAGE_BUCKET` on valinnainen, oletus on `entry_images`.

### 3) Käynnistä kehityspalvelin

```bash
npm run dev
```

---

## 📜 NPM-skriptit

- `npm run dev` - kehityspalvelin
- `npm run build` - TypeScript build + Vite production build
- `npm run preview` - tuotantobuildin esikatselu paikallisesti

---

## 📱 Responsiivinen käyttöliittymä

- **Mobile + tablet + kapeampi desktop (`< lg`)**:
  - hieman leveämpi mobiilisisältö (pienemmät sivumarginaalit)
  - alareunan näkymävaihdin: `Päiväkirja` / `Ruokaopas`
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

Sovellus käyttää Supabase Authia (email + password).

### Storage

Kuvat tallennetaan bucketiin, jonka nimi tulee muuttujasta:

- `VITE_SUPABASE_IMAGE_BUCKET` (oletus `entry_images`)

Varmista, että:
- bucket on olemassa
- käyttäjillä on tarvittavat upload/read-oikeudet

Jos näet virheen **Bucket not found**, bucketin nimi ei täsmää.

---

## 🗄 Tietokanta (public.entries)

Sovellus lukee ja kirjoittaa `public.entries`-tauluun käyttäjäkohtaisesti.

### Suositeltu skeema

```sql
create table if not exists public.entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  date date not null,
  food text,
  water numeric default 0 not null,
  weight numeric,
  length numeric,
  mood text,
  notes text,
  image_path text,
  "hasPooped" boolean default false not null,
  "isShedding" boolean default false not null,
  "calciumGiven" boolean default false not null,
  "vitaminGiven" boolean default false not null,
  "calciumD3Given" boolean default false not null,
  is_brumating boolean default false not null
);
```

> Jos käytössä on vanha `image_url`-sarake, nimeä se uudelleen:
>
> ```sql
> alter table public.entries rename column image_url to image_path;
> ```

### Migraatiot tässä repossa

`supabase/migrations/` sisältää valmiit migraatiot:

- `20260403112000_ensure_entries_image_path.sql`
- `20260404100000_ensure_entries_water_column.sql`
- `20260404103000_add_entries_vitamin_and_calcium_d3_columns.sql`
- `20260406100000_create_food_guide_table.sql`
- `20260410110000_isolate_entries_per_user.sql`
- `20260410133000_drop_entries_legacy_artifacts.sql`

Nämä varmistavat, että puuttuvat sarakkeet lisätään turvallisesti olemassa olevaan ympäristöön ja että
`food_guide`-taulu sekä sen RLS-policyt luodaan.

### Migraatioiden ajo

Jos käytät Supabase CLI:tä:

```bash
supabase db push
```

Tai aja SQL:t Supabasen SQL Editorissa.

---

## 🔐 RLS ja policyt

Ota käyttöön **Row Level Security** ainakin `entries`- ja `food_guide`-tauluihin.

`entries`-tauluun tarvitaan policyt, jotka sallivat kirjautuneelle käyttäjälle tarvittavat operaatiot:

- `select`
- `insert`
- `update`
- `delete`

`food_guide`-taulussa käyttäjän pitää voida:

- lukea oma ruokaopas
- lisätä/päivittää oma ruokaopasrivi (`upsert`)

Sovellus olettaa, että käyttäjällä on oikeus käsitellä vain omia rivejään.

## 🧪 Testaajan "puhdas pöytä" -käyttö

Jos haluat, että testaaja aloittaa aina ilman muiden dataa:

1. Luo testaajalle oma Supabase-käyttäjä (oma sähköposti + salasana).
2. Aja migraatio `20260410110000_isolate_entries_per_user.sql`.
3. Varmista, että `entries`-taulun RLS on päällä ja policyt käyttävät ehtoa `auth.uid() = user_id`.
4. Testaa kirjautumalla testaajatilille: näkymän pitää olla tyhjä, ellei kyseinen käyttäjä ole itse tallentanut merkintöjä.

Näin jokainen käyttäjä (myös testaaja) näkee vain oman datansa.

### Testaajan tunnukset (täytä itse)

Voit lisätä tähän testikäyttäjän kirjautumistiedot omaa käyttöä varten:

```text
Testaajan sähköposti: [lisää tähän]
Testaajan salasana: [lisää tähän]
```

> Turvallisuus: älä commitoi oikeita salasanoja julkiseen repositoryyn.

---

## 🐳 Docker-julkaisu

Buildissä Vite tarvitsee Supabase-ympäristömuuttujat build-arguina.
`Dockerfile` siirtää ne `ARG` -> `ENV` muodossa buildivaiheeseen.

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
│   └── migrations/
├── src/
│   ├── App.tsx
│   ├── supabaseClient.ts
│   ├── types.ts
│   └── components/
│       ├── FoodGuide.tsx
│       ├── EntryForm.tsx
│       ├── EntryList.tsx
│       ├── Login.tsx
│       ├── PrintableReport.tsx
│       ├── Stats.tsx
│       └── BrumationStats.tsx
└── README.md
```

---

## 💚 Pieni liskomainen muistilista

- Pidä `.env` kunnossa ennen devin käynnistystä.
- Aja migraatiot ennen kuin testaat uusia kenttiä.
- Varmista Storage-policyt ennen kuvalatauksia.
- Jos jokin tuntuu kylmältä ja hitaalta, tarkista ensin RLS ja bucketin nimi.
