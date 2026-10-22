# Changelog

Kaikki tähän projektiin tehdyt merkittävät muutokset dokumentoidaan tähän tiedostoon.

Formaatti perustuu [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) -käytäntöön,
ja versiointi noudattaa [Semantic Versioning](https://semver.org/) -periaatetta.

## [Unreleased]

### Added

- Tietosuoja: tietosuojaseloste (suomeksi ja englanniksi) rekisteröitymislomakkeella ja Asetuksissa sekä
  tietojen lataus JSON-tiedostona (`GET /auth/me/export`, GDPR:n tietojen siirrettävyys).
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

- Tietojen lataus Asetuksissa tuottaa nyt oletuksena luettavan PDF-tiedoston (tili, lemmikit, merkinnät,
  ruokaoppaat). JSON on edelleen ladattavissa erillisestä linkistä.

### Fixed

- Sovelluksen päivittäminen (esim. vetämällä ylhäältä alas) ei enää vaihda aktiivista lemmikkiä
  ensimmäisenä luotuun lemmikkiin, vaan pysyy viimeksi valitussa.

## [2.1.0] - 2026-09-21

Changelogin käyttöönottohetken versio (`package.json`). Tätä edeltävää historiaa ei ole
dokumentoitu tähän tiedostoon; uudet muutokset kirjataan jatkossa yllä olevaan
`[Unreleased]`-osioon ja siirretään omaan versio-osioonsa julkaisun yhteydessä.
