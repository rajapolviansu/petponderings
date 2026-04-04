# 🦎 Agama Tracker

Parta-agaman päiväkirjasovellus ruokailun, painon, pituuden ja voinnin seurantaan. Käyttöliittymässä näkyvä otsikko on **Aamos Loki**.

Sovellus on rakennettu Reactilla ja TypeScriptillä, ja data tallennetaan Supabaseen.

## ✨ Ominaisuudet

- Sähköposti + salasana -kirjautuminen (Supabase Auth)
- Päiväkirjamerkintöjen lisäys, muokkaus ja poisto
- Suodatus: kaikki, uloste, takin vaihto (nahanluonti), kalsium, lepo (brumaatio)
- Päivämerkinnän togglet: uloste, takin vaihto, kalsium, vitamiini, kalsium D3, lepo
- Yhteenvetokortit: viimeisin paino ja päivät viime ulosteesta (brumaation aikana erillinen näyttö)
- Lista: oletuksena uusin merkintä, laajennettavissa arkistoon (`Arkisto (n)`)
- Kuvan lisäys tiedostolatauksella Supabase Storageen; näytetään sivulla allekirjoitetun tai julkisen URL:n kautta
- Mobiiliystävällinen käyttöliittymä

## 🛠 Teknologiat

- React 18.3
- TypeScript ~5.6
- Vite 5.4
- Tailwind CSS 3.4
- `@supabase/supabase-js` ^2.97
- Docker + Nginx (tuotanto)

## 📦 Asennus ja paikallinen kehitys

### 1) Asenna riippuvuudet

```bash
npm install
```

Jos Vite ilmoittaa, ettei `@supabase/supabase-js` löydy, riippuvuudet eivät ole asentuneet — aja `npm install` uudelleen projektin juuressa.

### 2) Luo `.env` juureen

```env
VITE_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_KEY
VITE_SUPABASE_IMAGE_BUCKET=entry_images
```

> `VITE_SUPABASE_IMAGE_BUCKET` on valinnainen. Oletus on `entry_images`.

### 3) Käynnistä kehityspalvelin

```bash
npm run dev
```

## 📜 NPM-scriptit

- `npm run dev` — kehityspalvelin
- `npm run build` — TypeScript (`tsc -b`) + Vite production build
- `npm run preview` — esikatsele tuotantobuildia paikallisesti

## 🗂 Projektirakenne

```text
.
├── Dockerfile
├── nginx.conf
├── index.html
├── vite.config.ts
├── tailwind.config.js
├── postcss.config.js
├── package.json
├── public/
│   └── favicon.svg
├── src/
│   ├── main.tsx
│   ├── App.tsx
│   ├── styles.css
│   ├── vite-env.d.ts
│   ├── supabaseClient.ts
│   ├── types.ts
│   └── components/
│       ├── EntryForm.tsx
│       ├── EntryList.tsx
│       ├── Login.tsx
│       ├── Stats.tsx
│       └── BrumationStats.tsx
└── README.md
```

## 💾 Supabase: tietokanta

Sovellus käyttää `entries`-taulua. Tyypit (`src/types.ts`) vastaavat suunnilleen seuraavia sarakkeita:

- `id` — `uuid`, primary key, `default gen_random_uuid()`
- `date` — `date not null`
- `food` — `text`
- `water` — `numeric` (voi olla esim. `default 0`; kenttä on tyypeissä, lomake ei välttämättä täytä sitä vielä)
- `weight`, `length` — `numeric`
- `mood` — `text`
- `notes` — `text`
- `image_path` — `text`, Supabase Storage -objektin polku (vain tiedostolataus, ei erillistä URL-kenttää)
- `hasPooped` — `boolean default false`
- `isShedding` — `boolean default false`
- `calciumGiven` — `boolean default false`
- `vitaminGiven` — `boolean default false`
- `calciumD3Given` — `boolean default false`
- `is_brumating` — `boolean default false`

Esimerkkiluonti:

```sql
create table if not exists public.entries (
  id uuid primary key default gen_random_uuid(),
  date date not null,
  food text,
  water numeric default 0,
  weight numeric,
  length numeric,
  mood text,
  notes text,
  image_path text,
  hasPooped boolean default false,
  isShedding boolean default false,
  calciumGiven boolean default false,
  "vitaminGiven" boolean default false,
  "calciumD3Given" boolean default false,
  is_brumating boolean default false
);
```

Jos taulussa on vanha sarake `image_url`, nimeä se uudelleen:  
`alter table public.entries rename column image_url to image_path;`

Ota käyttöön **Row Level Security** ja policyt, jotka sallivat kirjautuneen käyttäjän `select` / `insert` / `update` / `delete` -operaatiot omille riveilleen (tai haluamallesi mallille).

## 🖼 Supabase Storage: kuvat

Kuvat ladataan bucketiin, jonka nimi tulee muuttujasta `VITE_SUPABASE_IMAGE_BUCKET` (oletus: `entry_images`).

Varmista:

1. Bucket on luotu Supabaseen.
2. Bucketin nimi täsmää ympäristömuuttujaan.
3. Storage policyt sallivat kirjautuneille käyttäjille upload- ja lukuoikeudet (sekä allekirjoitetut URL:t tarvittaessa).

Jos saat virheen `Bucket not found`, bucketin nimi ei täsmää.

## 🚀 Julkaisu (Docker)

Build-vaiheessa Vite tarvitsee Supabase-muuttujat. Katso täydet `ARG` / `ENV` -rivit tiedostosta `Dockerfile` (mm. `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_SUPABASE_IMAGE_BUCKET`). Buildattu `dist` tarjoillaan Nginxillä (`nginx.conf`).

Esimerkki buildista (muuta arvot):

```bash
docker build \
  --build-arg VITE_SUPABASE_URL=https://xxx.supabase.co \
  --build-arg VITE_SUPABASE_ANON_KEY=your_anon_key \
  --build-arg VITE_SUPABASE_IMAGE_BUCKET=entry_images \
  -t agama-tracker .
```
