# 🦎 Aamos Tracker

Parta-agaman päiväkirjasovellus ruokailun, painon, pituuden ja voinnin seurantaan.
Sovellus on rakennettu Reactilla ja TypeScriptillä, ja data tallennetaan Supabaseen.

## ✨ Ominaisuudet

- Sähköposti + salasana -kirjautuminen (Supabase Auth)
- Päiväkirjamerkintöjen lisäys, muokkaus ja poisto
- Suodatus: kaikki, uloste, nahanluonti, kalsium, lepo
- Yhteenvetokortit (viimeisin paino ja aika viime ulosteesta)
- Kuvan lisäys URL:na tai tiedostolatauksena Supabase Storageen
- Mobiiliystävällinen käyttöliittymä

## 🛠 Teknologiat

- React 18
- TypeScript
- Vite
- Tailwind CSS
- Supabase (Postgres, Auth, Storage)
- Docker + Nginx (tuotanto)

## 📦 Asennus ja paikallinen kehitys

### 1) Asenna riippuvuudet

```bash
npm install
```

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

- `npm run dev` – käynnistä kehityspalvelin
- `npm run build` – TypeScript build + Vite build
- `npm run preview` – aja tuotantobuild paikallisesti

## 🗂 Projektirakenne

```text
.
├── Dockerfile
├── nginx.conf
├── src/
│   ├── App.tsx
│   ├── main.tsx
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

Sovellus käyttää `entries`-taulua. Vähintään seuraavat sarakkeet kannattaa olla:

- `id uuid primary key default gen_random_uuid()`
- `date date not null`
- `food text`
- `weight numeric`
- `length numeric`
- `mood text`
- `notes text`
- `image_url text`
- `hasPooped boolean default false`
- `isShedding boolean default false`
- `calciumGiven boolean default false`
- `is_brumating boolean default false`

Esimerkkiluonti:

```sql
create table if not exists public.entries (
  id uuid primary key default gen_random_uuid(),
  date date not null,
  food text,
  weight numeric,
  length numeric,
  mood text,
  notes text,
  image_url text,
  hasPooped boolean default false,
  isShedding boolean default false,
  calciumGiven boolean default false,
  is_brumating boolean default false
);
```

## 🖼 Supabase Storage: kuvat

Kuvat ladataan bucketiin, jonka nimi tulee muuttujasta
`VITE_SUPABASE_IMAGE_BUCKET` (oletus: `entry_images`).

Varmista:

1. Bucket on luotu Supabaseen.
2. Bucketin nimi täsmää ympäristömuuttujaan.
3. Storage policyt sallivat kirjautuneille käyttäjille upload/select-toiminnot.

Jos saat virheen `Bucket not found`, bucketin nimi ei täsmää.

## 🚀 Julkaisu (Docker)

Dockerfile välittää Vite-muuttujat buildiin argumentteina:

```dockerfile
ARG VITE_SUPABASE_URL
ARG VITE_SUPABASE_ANON_KEY
ARG VITE_SUPABASE_IMAGE_BUCKET
ENV VITE_SUPABASE_URL=$VITE_SUPABASE_URL
ENV VITE_SUPABASE_ANON_KEY=$VITE_SUPABASE_ANON_KEY
ENV VITE_SUPABASE_IMAGE_BUCKET=$VITE_SUPABASE_IMAGE_BUCKET
```

Buildattu frontend tarjoillaan Nginxillä.
