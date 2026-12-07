# Changelog

Kaikki tähän projektiin tehdyt merkittävät muutokset dokumentoidaan tähän tiedostoon.

Formaatti perustuu [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) -käytäntöön,
ja versiointi noudattaa [Semantic Versioning](https://semver.org/) -periaatetta.

## [Unreleased]

### Added

- Lemmikin profiilikuvan voi vaihtaa omaan kuvaan (Lemmikin tiedot -ikkunassa) ja poistaa. Kuva näkyy
  etusivun otsikossa lajin emojin sijaan.

## [2.2.0] - 2026-11-02

### Added

- Tietosuoja: tietosuojaseloste (suomeksi ja englanniksi) rekisteröitymislomakkeella ja Asetuksissa sekä
  tietojen kopion voi pyytää sähköpostilla.
- Halloween-teema: teeman voi valita asetuksista (vaalea, tumma, halloween). Valinta tallentuu laitteelle.
- Muistutus, jos kissan kakkaamisesta on kulunut yli vuorokausi (koiralla edelleen 48 tuntia):
  sovelluksessa näkyvä ilmoituspalkki, sekä käyttäjän salliessa selainilmoitukset myös oikea
  järjestelmäilmoitus.
- Push-ilmoitukset kakkamuistutukseen: Asetuksista voi sallia ilmoitukset, jotka tulevat
  puhelimeen myös silloin, kun sovellus on suljettu. Vaatii palvelimelle VAPID-avainparin
  (ks. `server/README.md`).

- Käyttäjä voi poistaa tilinsä ja tietonsa pysyvästi Asetuksista (salasanavahvistus ja
  varmistusdialogi). Poisto kattaa luodut lemmikit, merkinnät, kuvat, ilmoitustilaukset ja
  selaimen offline-välimuistin.

### Changed

- Lemmikillä on yksi omistaja (sen luonut käyttäjä). Kakkamuistutuksen push-ilmoitus lähtee omistajalle.

### Removed

- Lemmikin jakaminen: kutsut, jäsenyydet ja roolit (omistaja/muokkaaja/katselija) sekä niihin liittyvät
  rajapinnat (`/pets/:petId/members`, `/pet-memberships/claim`). Tietokannan `pet_members`-taulu poistetaan
  migraatiolla `0006_drop_pet_members`.

### Fixed

- Sovelluksen päivittäminen (esim. vetämällä ylhäältä alas) ei enää vaihda aktiivista lemmikkiä
  ensimmäisenä luotuun lemmikkiin, vaan pysyy viimeksi valitussa.

## [2.1.0] - 2026-09-21

Changelogin käyttöönottohetken versio (`package.json`). Tätä edeltävää historiaa ei ole
dokumentoitu tähän tiedostoon; uudet muutokset kirjataan jatkossa yllä olevaan
`[Unreleased]`-osioon ja siirretään omaan versio-osioonsa julkaisun yhteydessä.
