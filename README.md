# 🦎 Aamos Tracker - Parta-agaman päiväkirja

Pieni ja tehokas web-sovellus parta-agaman (bearded dragon) elintoimintojen, ruokailun ja terveyden seurantaan. Sovellus on rakennettu modernilla teknologiapinolla, ja se tallentaa tiedot reaaliajassa suojattuun pilvipalveluun.

## ✨ Ominaisuudet

- **Pilvitallennus:** Kaikki merkinnät tallentuvat välittömästi Supabase-tietokantaan.
- **Käyttäjänhallinta:** Turvallinen sähköpostikirjautuminen Supabase Auth -järjestelmän kautta.
- **Kattava seuranta:** Paino, pituus, nahanluonti, kalsiumin saanti, mielentila ja vapaat muistiinpanot.
- **Kuvatuki:** Lisää merkintään kuva URL-osoitteena tai lataa tiedosto suoraan Supabase Storageen (esikatselu ennen tallennusta).
- **Tilastot:** Automaattinen kooste tallennetuista tiedoista hyvinvoinnin seuraamiseksi.
- **Pikasuodatus:** Selaa merkintöjä kategorioittain (esim. vain uloste- tai kalsium-päivät).
- **Mobiiliystävällinen:** Responsiivinen käyttöliittymä, joka toimii sujuvasti kaikilla laitteilla.

## 🛠 Teknologiapino

| Työkalu | Käyttötarkoitus |
| :--- | :--- |
| **React 18 & TypeScript** | Käyttöliittymä, komponentit ja tyypitys |
| **Supabase** | PostgreSQL-tietokanta ja käyttäjänhallinta (Auth) |
| **Vite** | Nopea kehitysympäristö ja build-työkalu |
| **Tailwind CSS** | Responsiivinen ja moderni ulkoasu |
| **Sliplane** | Automaattinen CI/CD-julkaisu ja Docker-hosting |
| **Docker & Nginx** | Sovelluksen paketointi ja tarjoilu tuotannossa |

## 🏗 Projektin rakenne

```text
agama-tracker/
├── Dockerfile              # Docker-build ohjeet ja ympäristömuuttujien haku
├── nginx.conf              # Nginx-konfiguraatio (SPA-reititys tuki)
├── tailwind.config.js      # Tailwind-teeman asetukset
├── src/
│   ├── main.tsx            # Sovelluksen käynnistyspiste
│   ├── App.tsx             # Päälogiikka, Auth-tilan seuranta ja haku
│   ├── supabaseClient.ts   # Supabase-yhteyden alustus (URL & Anon Key)
│   ├── types.ts            # TypeScript-rajapinnat (DiaryEntry)
│   ├── styles.css          # Globaalit tyylit ja Tailwind-importit
│   └── components/         # Uudelleenkäytettävät komponentit
│       ├── EntryForm.tsx   # Lomake merkintöjen lisäykseen ja muokkaukseen (sis. kuvan lisäys)
│       ├── EntryList.tsx   # Listaus tallennetuista merkinnöistä (sis. kuvan näyttö)
│       ├── Login.tsx       # Kirjautumisnäkymä
│       └── Stats.tsx       # Datan visualisointi tilastoiksi
```

## 🔐 Tietoturva

Sovelluksen tietoturva on rakennettu usealle tasolle:

- **Authentication:** Sovellus on suojattu Supabase Authilla. Vain kirjautuneet käyttäjät pääsevät käsiksi sovelluksen päätoimintoihin.
- **Row Level Security (RLS):** Tietokantatasolla on käytössä RLS-säännöt. Tämä varmistaa, että vaikka joku saisi haltuunsa API-avaimet, hän ei voi lukea tai muokata muiden käyttäjien dataa.
- **Environment Variables:** Salaisia avaimia (kuten Supabase URL ja API-avain) ei tallenneta suoraan koodiin tai versiohallintaan, vaan ne syötetään sovellukseen rakennusvaiheessa.
- **CORS:** Tietokantayhteydet on rajoitettu sallittuihin domaineihin.

## 🚀 Käyttöönotto

### 1) Paikallinen kehitys

Asenna riippuvuudet ja käynnistä kehityspalvelin:

```bash
npm install
npm run dev
```

Muista luoda `.env`-tiedosto juureen ja lisätä tarvittavat:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`
- `VITE_SUPABASE_IMAGE_BUCKET` (valinnainen, oletus `entry_images`)

### 2) Julkaisu (Sliplane / Docker)

Sovellus on optimoitu julkaistavaksi Docker-kontissa. Julkaisuprosessi (CI/CD) Sliplanessa:

- **Build-argumentit:** Dockerfile ottaa vastaan avaimet argumentteina:

```dockerfile
ARG VITE_SUPABASE_URL
ARG VITE_SUPABASE_ANON_KEY
ARG VITE_SUPABASE_IMAGE_BUCKET
ENV VITE_SUPABASE_URL=$VITE_SUPABASE_URL
ENV VITE_SUPABASE_ANON_KEY=$VITE_SUPABASE_ANON_KEY
ENV VITE_SUPABASE_IMAGE_BUCKET=$VITE_SUPABASE_IMAGE_BUCKET
```

- **Paketointi:** Sovellus buildataan ja tarjoillaan kevyen Nginx-palvelimen kautta.
- **Automaatio:** Jokainen `git push` laukaisee automaattisen uudelleenrakennuksen ja julkaisun.

## 💾 Tietokannan valmistelu

Jotta sovellus toimii, Supabase-tietokannassa on oltava `entries`-taulukko, jossa:

- `id` on tyyppiä `uuid` (pääavain), oletuksena `gen_random_uuid()`
- `image_url` on tyyppiä `text` (nullable)

Jos `image_url` puuttuu, sen voi lisätä:

```sql
alter table entries
add column if not exists image_url text;
```

## 🖼 Kuvien lataus (Supabase Storage)

Sovellus lataa tiedostona valitut kuvat Supabase Storageen ja tallentaa merkinnälle kuvan julkisen URL-osoitteen (`image_url`).

Tarvitset Supabase-projektiin bucketin (oletusnimi `entry_images`, tai ympäristömuuttujalla `VITE_SUPABASE_IMAGE_BUCKET`):

1. Luo bucket Supabase Dashboardissa.
2. Aseta bucket julkiseksi **tai** rakenna erillinen signed URL -ratkaisu yksityiselle bucketille.
3. Lisää tarvittavat Storage policyt kirjautuneille käyttäjille (upload/select).

Jos saat virheen `Bucket not found`, bucketin nimi ei täsmää sovelluksen käyttämään arvoon.
Tarkista että:
- `VITE_SUPABASE_IMAGE_BUCKET` on asetettu build-ympäristöön (esim. Sliplane).
- Bucket on luotu juuri samalla nimellä Supabase Storageen.

Kehitetty rakkaudella Aamosta ja parta-agamien hyvinvoinnin seurantaa kohtaan. 🦎💚
