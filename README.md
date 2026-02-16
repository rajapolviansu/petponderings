# 🦎 Parta-agama Päiväkirja

Yksinkertainen ja nätisti muotoiltu päiväkirja-sovellus bearded dragon -liskioiden (parta-agaramien) hoitoon. Seuraa ruokaa, kylpyjä, nahden vaihtoa, terveydentilaa ja muita tärkeitä tietoja.

## Ominaisuudet

- 📅 Päivämäärä-pohjainen merkinnät
- 🍽️ Ruoan ja juomisen seuranta
- 🛁 Kylpyjen ja nahden vaihdon merkitseminen
- 💩 Ulosteiden seuranta
- 🏥 Eläinlääkärin muistiinpanot
- 📸 Kuvan lataus merkintään
- 🎨 Moderni ja responsiivinen käyttöliittymä
- 🔒 Turvalliset ympäristömuuttujat (.env-tiedosto)

## Vaatimukset

- Selain (moderni Chrome, Firefox, Safari, Edge)
- Node.js (v14+) — vain `.env` → `env.js` generointia varten
- Supabase-tili ([supabase.com](https://supabase.com))
  - PostgreSQL-tietokanta
  - `images`-storage-bucket
  - Anon-avain ja project URL

## Asennus

### 1. Kloonaa repository
```bash
git clone https://github.com/kailaanmakiansu/agama-tracker.git
cd agama-tracker
```

### 2. Aseta Supabase-avaimet
Kopioi esimerkkitiedosto:
```bash
cp .env.example .env
```

Avaa `.env` ja täytä:
```
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_KEY=your-anon-key-here
```

Löydät nämä arvot Supabase-projektista:
- Settings → API
- `Project URL` → `SUPABASE_URL`
- `anon` public key → `SUPABASE_KEY`

### 3. Generoi env.js
```bash
node generate_env.js
```

Tämä luo `env.js` tiedoston (jonka `.gitignore` ignoroi), kun selain lataa sovellusta.

### 4. Avaa selaimessa
```bash
# Yksinkertainen paikallinen palvelu:
python3 -m http.server 8000
# tai
npx http-server

# Avaa: http://localhost:8000
```

## Supabase-konfiguraatio

### Taulun luonti
Luo `entries`-taulu Supabasessa (SQL Editor):
```sql
create table entries (
  id bigint primary key generated always as identity,
  date date not null,
  food text,
  bath boolean default false,
  shed boolean default false,
  poop boolean default false,
  vet text,
  water text,
  mood text,
  image_url text,
  created_at timestamp default now()
);
```

### Storage-bucket
1. Supabase → Storage
2. Luo uusi bucket: `images`
3. Aseta Access Policy: `Public` (tai rajoita oikeudet tarpeen mukaan)

## Käyttöohjeet

1. **Uusi merkintä:**
   - Valitse päivämäärä (pakollinen)
   - Lisää kuva (valinnainen)
   - Täytä ruoka/kommentit
   - Merkitse kylpy, nahanvaihto, kakka
   - Lisää muita huomioita (eläinlääkäri, vesi, vointi)
   - Klikkaa "Tallenna"

2. **Merkintöjen katseleminen:**
   - Merkinnät näkyvät alempana "Merkinnät"-osassa
   - Viimeisin merkintä näkyy ensin
   - Klikkaa "Päivitä merkinnät" ladataksesi uusimmat

## Turvallisuus

- **Avaimet ovat turvassa:** `.env` sisältää Supabase-avaimet; `.gitignore` estää niiden joutumisen versionhallintaan
- **Generated `env.js`:** Luodaan paikallisesti `.env`:stä eikä koskaan commitoida
- **Ohjeet:**
  - Älä jaa `.env`-tiedostoa
  - Käytä ilmaisia/testialueita kehitykselle
  - Tuotannossa käytä URL-osoitteen salasana-suojausta tai palvelinta

## Rakenne

```
agama-tracker/
├── index.html           # Pääsovellus (HTML + CSS + JS)
├── .env.example         # Esimerkki ympäristömuuttujista
├── .env                 # Todelliset avaimet (gitignore'd)
├── env.js               # Generoidut avaimet (gitignore'd)
├── generate_env.js      # Skripti env.js luontiin
├── .gitignore           # Jätetään huomiotta versionhallinnassa
└── README.md            # Tämä tiedosto
```

## Kehitys

Muita mahdollisia parannuksia:
- Kuva-esikatselu ennen latausta
- Merkintöjen muokkaus/poisto
- Tilastot ja kaaviot
- Vientitoiminnallisuus (CSV/PDF)
- Mobiili-sovellus (React Native, Flutter)

## Vianmääritys

**Q: En voi tehdä merkintää.**  
A: Varmista että:
- `.env` on asetettu oikein
- `node generate_env.js` on ajettu
- Selaimen konsolissa ei ole virheitä (DevTools: F12 → Console)
- Supabase `entries`-taulu ja `images`-bucket on luotu

**Q: Kuvat eivät lataudu.**  
A: Tarkista:
- `images` bucket on julkinen tai käyttäjällä on oikeudet
- Storage URL on Supabase-projektivin perusteella oikea
- Tiedostokoko on kohtuullinen

**Q: "SINUN_SUPABASE_URL" -virhe selaimen konsolissa.**  
A: `env.js` ei ole generloitu. Aja:
```bash
node generate_env.js
```

## Lisenssit

Projekti on avoimen lähdekoodin ja vapaasti muokattavissa. Käytä haluamallasi tavalla.

---

Ongelmat? Katso GitHub issues, tai lisää PR!
