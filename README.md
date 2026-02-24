# Parta-agaman päiväkirja

Pieni web-sovellus parta-agaman (bearded dragon) päiväkirjamerkintöjen seuraamiseen: ruoka, vesi, paino, pituus, mielentila ja muistiinpanot.

## Käytetyt työkalut

| Työkalu | Käyttötarkoitus |
|--------|------------------|
| **React 18** | Käyttöliittymän komponentit ja tila |
| **TypeScript** | Tyypitys ja kehityskokemus |
| **Vite** | Kehityspalvelin, build ja bundlaus |
| **Tailwind CSS** | Ulkoasun utility-luokat ja teema |
| **PostCSS** | CSS-käsittely (Tailwind, Autoprefixer) |
| **Autoprefixer** | Vendor-prefixit tuetuille selaimille |

## Sovelluksen runko

- **Sisäänkäynti:** `index.html` lataa `src/main.tsx`, joka renderöi React-sovelluksen juureen (`#root`).
- **Pääsovellus:** `App.tsx` hallitsee päiväkirjamerkintöjen tilan (`entries`), lukee/tallentaa localStorageen ja välittää propsit lomakkeelle ja listalle.
- **Komponentit:** Lomake (`EntryForm`) lisää merkintöjä, lista (`EntryList`) näyttää ja poistaa merkintöjä.
- **Tiedot:** Tyypit määritelty `types.ts`:ssä; tyylit Tailwindilla `styles.css` + `tailwind.config.js`.

```
agama-tracker/
├── index.html              # HTML-pohja, juuri #root
├── package.json
├── vite.config.ts          # Vite + React -plugin
├── tailwind.config.js      # Tailwind-teema (värit, fontit)
├── postcss.config.js      # PostCSS (tailwindcss, autoprefixer)
├── tsconfig.json          # TypeScript (src)
├── tsconfig.node.json      # TypeScript (Vite-config)
└── src/
    ├── main.tsx            # React-piste: createRoot, App
    ├── App.tsx             # Tila, localStorage, EntryForm + EntryList
    ├── types.ts            # DiaryEntry -tyyppi
    ├── styles.css          # @tailwind + body-tyylit
    ├── vite-env.d.ts       # Tyypit (Vite client, CSS-importit)
    └── components/
        ├── EntryForm.tsx   # Lomake: päivä, ruoka, vesi, paino, pituus, mielentila, muistiinpanot
        └── EntryList.tsx   # Merkintöjen lista, poisto-nappi
```

## Käynnistys

```bash
npm install
npm run dev
```

Avaa selaimessa osoite, jonka Vite tulostaa (yleensä http://localhost:5173).

## Build

```bash
npm run build
```

Tuotantoversion esikatselu:

```bash
npm run preview
```

## Tietojen tallennus

Merkinnät tallennetaan selaimen **localStorage**-tietoon avaimella `agama-diary`. Data pysyy koneellasi; palvelinta tai tietokantaa ei käytetä.
