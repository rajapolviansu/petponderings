# Parta-agaman päiväkirja

Pieni web-sovellus parta-agaman (bearded dragon) päiväkirjamerkintöjen seuraamiseen: ruoka, vesi, paino, pituus, mielentila ja muistiinpanot.

## Teknologiat

- React 18 + TypeScript
- Vite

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

## Projektin rakenne

- `src/App.tsx` – pääsovellus ja tilan hallinta
- `src/components/EntryForm.tsx` – uuden merkinnän lomake
- `src/components/EntryList.tsx` – merkintöjen listaus ja poisto
- `src/types.ts` – TypeScript-tyypit
- `src/styles.css` – tyylit
