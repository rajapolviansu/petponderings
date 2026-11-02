# Pet Ponderings – Vaatimusmäärittely

| | |
|---|---|
| **Versio** | 1.0 (luonnos) |
| **Päiväys** | 2.11.2026 |
| **Sovelluksen versio** | 2.1.0 + Unreleased (ks. [`CHANGELOG.md`](../CHANGELOG.md)) |
| **Tila** | Laadittu olemassa olevan toteutuksen pohjalta (koodi, README, CHANGELOG, tietokantaskeema) |

> Tämä dokumentti kuvaa, **mitä** sovelluksen tulee tehdä. Tekninen toteutus on kuvattu tiedostoissa
> [`README.md`](../README.md), [`server/README.md`](../server/README.md),
> [`LOCAL_DEVELOPMENT.md`](LOCAL_DEVELOPMENT.md) ja [`OFFLINE_SUPPORT.md`](OFFLINE_SUPPORT.md).
> Kohdat, jotka on merkitty **[Avoin]**, ovat tarkennettavia tai päätettäviä asioita, joita
> koodista ei voinut päätellä.

---

## 1. Johdanto

### 1.1 Tarkoitus

Pet Ponderings on lemmikin päiväkirjasovellus: yksi paikka, jossa seurataan lemmikin ruokintaa,
painoa, terveyttä ja tärkeitä hetkiä. Sovellus tukee lajikohtaisia ominaisuuksia (lisko, kissa,
koira, papukaija, käärme, rotta, hamsteri ja muu).

### 1.2 Tavoitteet

- Kirjata lemmikin päivittäinen hoito nopeasti ja vaivattomasti, myös puhelimella ja ilman verkkoyhteyttä.
- Antaa kokonaiskuva lemmikin kehityksestä (paino, hoitotoimet) ja tuottaa eläinlääkärille sopiva raportti.
- Mahdollistaa lemmikin hoidon jakaminen perheen tai muiden hoitajien kesken.
- Muistuttaa hoitajaa asioista, jotka helposti unohtuvat (esim. kakkaaminen).
- Suojata käyttäjän henkilötiedot ja noudattaa tietosuojavaatimuksia.

### 1.3 Rajaukset (ei kuulu sovellukseen)

- Ei eläinlääketieteellistä diagnosointia tai hoitosuosituksia. Ruokaopas on käyttäjän omaa sisältöä.
- Ei maksullisia ominaisuuksia, mainoksia tai sosiaalista mediaa (julkinen jakaminen, seuraajat).
- Ei natiivisovelluksia: sovellus toimitetaan verkkosovelluksena (PWA).
- Ei lemmikkiin liittyvää kaupankäyntiä tai eläinlääkärivarausta.

### 1.4 Määritelmät

| Termi | Selitys |
|---|---|
| Lemmikki | Seurattava eläin; kuuluu yhdelle tai useammalle käyttäjälle |
| Merkintä (entry) | Yhden päivän päiväkirjamerkintä lemmikille |
| Hoitotoimi / hoitomerkintä | Merkinnässä kirjattava tapahtuma, esim. kakkaaminen, nahanluonti, lääkitys |
| Jäsen | Käyttäjä, jolla on rooli lemmikin tietoihin (omistaja, muokkaaja, katselija) |
| Outbox | Laitteen paikallinen jono offline-tilassa tehdyille muutoksille |
| PWA | Asennettava verkkosovellus (Progressive Web App) |

---

## 2. Käyttäjät ja roolit

### 2.1 Käyttäjäryhmät

- **Lemmikinomistaja** – pääkäyttäjä; pitää päiväkirjaa yhdelle tai useammalle lemmikille.
- **Perheenjäsen / hoitaja** – kirjaa hoitoa jaetulle lemmikille tai seuraa sitä.
- **Katselija** – esim. eläinlääkäri tai lemmikkihoitaja, joka vain lukee tietoja.

### 2.2 Roolit ja oikeudet lemmikkikohtaisesti

Oikeudet määräytyvät lemmikkikohtaisen jäsenyyden roolin mukaan. Käyttäjä pääsee käsiksi vain
niihin lemmikkeihin, joiden jäsen hän on.

| Toiminto | Omistaja | Muokkaaja | Katselija |
|---|:-:|:-:|:-:|
| Lemmikin tietojen ja merkintöjen katselu | ✔ | ✔ | ✔ |
| Ruokaoppaan katselu | ✔ | ✔ | ✔ |
| Merkintöjen lisäys, muokkaus, poisto | ✔ | ✔ | – |
| Kuvien lisäys ja poisto | ✔ | ✔ | – |
| Ruokaoppaan muokkaus | ✔ | ✔ | – |
| Lemmikin tietojen muokkaus | ✔ | – | – |
| Lemmikin poisto | ✔ | – | – |
| Jäsenten kutsuminen, roolien muutos, jäsenen poisto | ✔ | – | – |

---

## 3. Toiminnalliset vaatimukset

Prioriteetit: **M** = pakollinen (Must), **S** = tärkeä (Should), **C** = toivottu (Could).
Kaikki alla olevat vaatimukset on toteutettu nykyisessä sovelluksessa, ellei toisin mainita.

### 3.1 Tunnistautuminen ja tili

| ID | Vaatimus | Prio |
|---|---|:-:|
| FR-AUTH-01 | Käyttäjä voi rekisteröityä sähköpostiosoitteella ja salasanalla. Salasanan vähimmäispituus on 8 merkkiä. | M |
| FR-AUTH-02 | Sähköpostiosoitteen tulee olla yksilöllinen; kaksi tiliä samalla osoitteella ei ole sallittu. | M |
| FR-AUTH-03 | Käyttäjä voi kirjautua sisään ja ulos. Istunto säilyy JWT:llä httpOnly-evästeessä. | M |
| FR-AUTH-04 | Käyttäjä voi palauttaa unohtuneen salasanan: palautuslinkki lähetetään sähköpostiin, ja linkki vanhenee. | M |
| FR-AUTH-05 | Salasanat tallennetaan vain tiivisteenä (hash), ei koskaan selkotekstinä. | M |
| FR-AUTH-06 | Käyttäjä voi asettaa nimimerkin. | C |
| FR-AUTH-07 | Käyttäjä voi poistaa tilinsä Asetuksista. Poisto vaatii salasanan uudelleensyöttämisen ja vahvistusdialogin. Poisto poistaa pysyvästi käyttäjän luomat lemmikit, merkinnät, kuvat ja ilmoitustilaukset sekä selaimen offline-välimuistin. | M |
| FR-AUTH-08 | Rekisteröitymislomakkeella näytetään tietosuojaseloste (suomeksi ja englanniksi). | M |

### 3.2 Lemmikkien hallinta

| ID | Vaatimus | Prio |
|---|---|:-:|
| FR-PET-01 | Käyttäjä voi luoda useita lemmikkejä. Pakolliset tiedot: nimi ja laji. | M |
| FR-PET-02 | Lajivaihtoehdot: lisko, kissa, koira, papukaija, käärme, rotta, hamsteri, muu. | M |
| FR-PET-03 | Valinnaiset tiedot: rotu, ikä, vapaa muistiinpano. Rodulle on automaattitäydennys. | S |
| FR-PET-04 | Lemmikin luoja tulee automaattisesti sen omistajaksi. | M |
| FR-PET-05 | Omistaja voi muokata lemmikin tietoja ja poistaa lemmikin. Poisto poistaa myös sen merkinnät ja kuvat. | M |
| FR-PET-06 | Käyttäjä näkee ja voi vaihtaa aktiivisen lemmikin. Sovellus muistaa viimeksi valitun lemmikin myös päivityksen jälkeen. | M |
| FR-PET-07 | Lomake ja näkymät mukautuvat lajin mukaan (ks. 3.3). | M |

### 3.3 Päiväkirjamerkinnät

| ID | Vaatimus | Prio |
|---|---|:-:|
| FR-ENT-01 | Käyttäjä voi lisätä, muokata ja poistaa päiväkirjamerkinnän lemmikille (rooli omistaja tai muokkaaja). | M |
| FR-ENT-02 | Merkinnän tiedot: päivämäärä (pakollinen), ruoka, vesi, paino, pituus, mieliala, vapaa muistiinpano. | M |
| FR-ENT-03 | Yhteiset hoitomerkinnät: kakkaaminen, lääkitys (lääkkeen nimi ja annos). | M |
| FR-ENT-04 | Liskoille ja käärmeille: nahanluonti, kalsium, kalsium + D3, vitamiini sekä lepotila (brumaatio). | M |
| FR-ENT-05 | Lajikohtaiset hoitomerkinnät tallennetaan avain–arvo-muodossa (`care_flags`), jotta uusia voi lisätä ilman tietokantamuutosta: koira (rokotus, puutiaiskäsittely, madotus, hampaiden pesu, kynsien leikkuu, tassuvaha, turkinhoito, ulkoilu), kissa (hiekkalaatikon siivous, kynsien leikkuu, karvapallojen esto, rokotus, madotus, hampaiden tarkistus), papukaija (sulkasato, nokan/kynsien tarkistus, tuore ruoka, seeprakalmari, UV-valo, lentoaika, kylpy), rotta (häkin siivous, virikkeet, hampaiden tarkistus, kasvainten ja hengityksen tarkistus), hamsteri (häkin siivous, virikkeet, hampaiden tarkistus). | S |
| FR-ENT-06 | Paino tallennetaan aina grammoina. Kissoilla ja koirilla se syötetään ja esitetään kiloina (muunnos vain käyttöliittymässä). | M |
| FR-ENT-07 | Merkintään voi liittää enintään 3 kuvaa. Kuvia voi lisätä ja poistaa, ja ne avautuvat suurennettuina (lightbox). | M |
| FR-ENT-08 | Merkintälista on selattavissa ja suodatettavissa; merkintää voi muokata listasta. | M |
| FR-ENT-09 | Lomake muistaa viimeksi käytetyt ruoat nopeampaa syöttöä varten. | C |

### 3.4 Ruokaopas

| ID | Vaatimus | Prio |
|---|---|:-:|
| FR-FOOD-01 | Jokaisella lemmikillä on oma ruokaopas: vapaa teksti sekä ruokalistat. | S |
| FR-FOOD-02 | Kaikki jäsenet voivat katsella opasta; omistaja ja muokkaaja voivat muokata sitä. | S |

### 3.5 Tilastot ja raportit

| ID | Vaatimus | Prio |
|---|---|:-:|
| FR-STAT-01 | Tilastonäkymä näyttää painon ja hoitotoimien kehityksen ajan yli. | M |
| FR-STAT-02 | Lepotilaa (brumaatiota) tarvitseville lajeille näytetään lepotilatilastot. | S |
| FR-STAT-03 | Tulostettava eläinlääkäriraportti sisältää lemmikin tiedot ja eläinlääkärille olennaiset merkintätiedot. | M |

### 3.6 Jakaminen ja jäsenyydet

| ID | Vaatimus | Prio |
|---|---|:-:|
| FR-MEM-01 | Omistaja voi kutsua käyttäjän lemmikin jäseneksi sähköpostiosoitteella ja valita roolin (omistaja, muokkaaja, katselija). | M |
| FR-MEM-02 | Kutsu voidaan tehdä osoitteelle, jolla ei vielä ole tiliä. Kutsu toteutuu (claim), kun käyttäjä rekisteröityy tai kirjautuu kyseisellä osoitteella. | M |
| FR-MEM-03 | Omistaja voi muuttaa jäsenen roolin ja poistaa jäsenen. | M |
| FR-MEM-04 | Lemmikillä on aina oltava vähintään yksi hyväksytty omistaja; viimeisen omistajan poisto tai alentaminen estetään. | M |
| FR-MEM-05 | Käyttäjä näkee ja voi muokata vain niitä lemmikkejä, joiden jäsen hän on; rajaus pakotetaan palvelimella. | M |

### 3.7 Muistutukset ja ilmoitukset

| ID | Vaatimus | Prio |
|---|---|:-:|
| FR-NOT-01 | Sovelluksessa näytetään muistutuspalkki, jos kissan kakkaamisesta on kulunut yli 24 tuntia tai koiran yli 48 tuntia. | S |
| FR-NOT-02 | Käyttäjä voi sallia push-ilmoitukset Asetuksista. Palvelin lähettää kakkamuistutuksen kaikille lemmikin hyväksytyille jäsenille, joilla on ilmoitustilaus, myös sovelluksen ollessa suljettuna. | S |
| FR-NOT-03 | Muistutus lähetetään kerran per kakkamerkintä, ei toistuvasti jokaisella tarkistuskerralla. Palvelin tarkistaa tilanteen 15 minuutin välein. | S |
| FR-NOT-04 | Push-ilmoitus lähetetään käyttäjän kielellä (fi/en). | S |
| FR-NOT-05 | Jos palvelimelle ei ole määritetty VAPID-avaimia, push-ilmoitukset ovat pois käytöstä ilman virheitä; sovelluksen sisäinen muistutus toimii silti. | S |
| FR-NOT-06 | Yksittäisen ilmoitustilauksen epäonnistuminen (esim. vanhentunut tilaus) ei estä muiden ilmoitusten lähettämistä. Vanhentuneet tilaukset poistetaan. | S |

### 3.8 Reaaliaikainen synkronointi

| ID | Vaatimus | Prio |
|---|---|:-:|
| FR-RT-01 | Muutokset (merkinnät, lemmikit) päivittyvät WebSocket-yhteydellä muille samaan lemmikkiin oikeutetuille avoimille istunnoille ja laitteille ilman sivun uudelleenlatausta. | S |
| FR-RT-02 | Reaaliaikaviestit lähetetään vain lemmikin jäsenille. | M |

### 3.9 Offline-tuki (PWA)

Tarkempi kuvaus: [`OFFLINE_SUPPORT.md`](OFFLINE_SUPPORT.md).

| ID | Vaatimus | Prio |
|---|---|:-:|
| FR-OFF-01 | Sovellus on asennettavissa mobiililaitteelle ja työpöydälle (PWA). | M |
| FR-OFF-02 | Sovelluskuori ja aiemmin ladatut tiedot (lemmikit, merkinnät, ruokaopas) ovat luettavissa ilman verkkoyhteyttä. | M |
| FR-OFF-03 | Merkintöjen ja ruokaoppaan lisäys, muokkaus ja poisto onnistuu offline-tilassa; muutokset jonotetaan ja synkronoidaan automaattisesti yhteyden palatessa. | M |
| FR-OFF-04 | Offline-välimuisti ja outbox eritellään käyttäjäkohtaisesti, jotta jaetulla laitteella tiedot eivät vuoda tilien välillä. | M |
| FR-OFF-05 | Offline-tilasta ilmoitetaan käyttäjälle selkeällä bannerilla. | S |
| FR-OFF-06 | Kuvien lisäys on offline-tilassa estetty ja siitä kerrotaan käyttäjälle (tunnettu rajoite; ks. **[Avoin]** kohta 8). | S |
| FR-OFF-07 | Sovellus päivittyy automaattisesti uuden version julkaisun jälkeen. | S |

### 3.10 Asetukset ja kielituki

| ID | Vaatimus | Prio |
|---|---|:-:|
| FR-SET-01 | Käyttöliittymä on suomeksi ja englanniksi. Oletuskieli on suomi. Kielen valinta tallentuu käyttäjän asetuksiin. | M |
| FR-SET-02 | Käyttäjä voi valita 12 tai 24 tunnin kellonaikamuodon (oletus 24 h). | S |
| FR-SET-03 | Käyttäjä voi valita teeman: vaalea, tumma tai Halloween. Valinta tallentuu laitteelle. | C |
| FR-SET-04 | Asetuksista pääsee lukemaan tietosuojaselosteen, ja siellä ohjeistetaan pyytämään tietojen kopio sähköpostilla. | M |

### 3.11 Kuvien tallennus

| ID | Vaatimus | Prio |
|---|---|:-:|
| FR-IMG-01 | Kuvat tallennetaan joko palvelimen levylle (paikallinen tallennus) tai Backblaze B2 -objektivarastoon, ympäristömuuttujalla valittavasti. | M |
| FR-IMG-02 | Kuvia voi hakea vain oikeutettu käyttäjä (allekirjoitetut kuvalinkit). | M |
| FR-IMG-03 | Kun merkintä, lemmikki tai tili poistetaan, siihen liittyvät kuvat poistetaan. | M |

---

## 4. Ei-toiminnalliset vaatimukset

### 4.1 Tietoturva

| ID | Vaatimus |
|---|---|
| NFR-SEC-01 | Istunto välitetään httpOnly-evästeellä; tuotannossa `COOKIE_SECURE=true` ja liikenne HTTPS:n yli. |
| NFR-SEC-02 | Pääsynhallinta tarkistetaan palvelimella jokaisessa lemmikkikohtaisessa kutsussa roolin mukaan (ks. 2.2). Käyttöliittymän piilotukseen ei luoteta. |
| NFR-SEC-03 | Kaikki API-syötteet validoidaan palvelimella (zod). |
| NFR-SEC-04 | CORS rajataan ympäristömuuttujalla määritettyyn alkuperään. |
| NFR-SEC-05 | Salasanan palautuksen tunnus tallennetaan tiivisteenä ja vanhenee. Tunnusta ei saa palauttaa API-vastauksessa tuotannossa (`EXPOSE_PASSWORD_RESET_TOKEN=false`). |
| NFR-SEC-06 | Salaisuudet (JWT_SECRET vähintään 16 merkkiä, API-avaimet, VAPID-avaimet) annetaan ympäristömuuttujina eikä niitä tallenneta versionhallintaan. |
| NFR-SEC-07 | Sähköpostin lähetys (salasanan palautus) tapahtuu Brevo-palvelun kautta vahvistetulta lähettäjäosoitteelta. |

### 4.2 Tietosuoja (GDPR)

| ID | Vaatimus |
|---|---|
| NFR-PRV-01 | Käyttäjälle esitetään tietosuojaseloste ennen rekisteröitymistä. |
| NFR-PRV-02 | Käyttäjä voi poistaa tilinsä ja kaikki siihen liittyvät tiedot itse (oikeus tulla unohdetuksi). |
| NFR-PRV-03 | Käyttäjä voi pyytää kopion tiedoistaan sähköpostilla. |
| NFR-PRV-04 | Sovellus tallentaa vain toiminnan kannalta tarpeelliset henkilötiedot (sähköposti, nimimerkki, asetukset). |

### 4.3 Käytettävyys

| ID | Vaatimus |
|---|---|
| NFR-USA-01 | Käyttöliittymä on mobiili ensin -periaatteella suunniteltu ja toimii myös tabletilla ja työpöydällä. |
| NFR-USA-02 | Tavallisen päivämerkinnän tekeminen onnistuu muutamalla napautuksella. |
| NFR-USA-03 | Tekstien ja kuvakkeiden kontrastin tulee olla riittävä vaalealla ja tummalla teemalla. |
| NFR-USA-04 | Tuhoavat toiminnot (poistot) vaativat vahvistuksen. |
| NFR-USA-05 | Käyttäjän näkemät tekstit tulevat käännöstiedostoista (i18n), ei kovakoodattuina. |

### 4.4 Suorituskyky ja luotettavuus

| ID | Vaatimus |
|---|---|
| NFR-PERF-01 | Luku tapahtuu ensisijaisesti paikallisesta välimuistista, jolloin näkymät aukeavat ilman verkkoviivettä. **[Avoin]** Mitattavat tavoitteet (esim. latausaika) on määrittelemättä. |
| NFR-REL-01 | Offline-tilassa tehdyt muutokset eivät saa kadota; outbox säilyy laitteella, kunnes synkronointi onnistuu. |
| NFR-REL-02 | Palvelimella on terveystarkistuspäätepiste (`/health`) valvontaa varten. |
| NFR-REL-03 | Tietokantamuutokset ajetaan migraatioilla (Drizzle) ja palvelin käynnistyy migraatioiden jälkeen. |

### 4.5 Ylläpidettävyys

| ID | Vaatimus |
|---|---|
| NFR-MNT-01 | Koodi on TypeScriptillä; frontend ja backend testataan Vitestillä. Uusille ominaisuuksille kirjoitetaan testit. |
| NFR-MNT-02 | Lajikohtaiset hoitotoimet voi lisätä ilman tietokantamuutosta. |
| NFR-MNT-03 | Merkittävät muutokset kirjataan [`CHANGELOG.md`](../CHANGELOG.md)-tiedostoon. |

### 4.6 Yhteensopivuus

| ID | Vaatimus |
|---|---|
| NFR-CMP-01 | Tuetut selaimet: uusimmat Chrome, Safari, Firefox ja Edge (mobiili ja työpöytä). **[Avoin]** Tarkka tuettujen versioiden lista on määrittelemättä. |
| NFR-CMP-02 | Android-laitteilla sovellus toimii asennettuna PWA:na koko näytön tilassa (edge-to-edge). |

---

## 5. Tietomalli (yleiskuvaus)

Täydellinen skeema: [`server/src/db/schema.ts`](../server/src/db/schema.ts).

| Entiteetti | Kuvaus | Keskeiset kentät |
|---|---|---|
| `users` | Käyttäjätili | email (uniikki), password_hash, nickname, language, time_format |
| `pets` | Lemmikki | name, species, breed, age, notes, created_by |
| `pet_members` | Lemmikin jäsenyys | pet_id, user_id tai email (kutsu), role (owner/editor/viewer), accepted_at |
| `entries` | Päiväkirjamerkintä | pet_id, user_id, date, food, water, weight, length, mood, notes, hoitomerkinnät, care_flags (JSON), image_paths (max 3) |
| `food_guide` | Lemmikin ruokaopas | pet_id, content, food_lists (JSON) |
| `push_subscriptions` | Selaimen push-tilaus | user_id, endpoint (uniikki), p256dh, auth |

Suhteet: käyttäjä ↔ lemmikki on moni-moneen `pet_members`-taulun kautta. Lemmikin poisto poistaa
sen merkinnät, jäsenyydet ja ruokaoppaan (`ON DELETE CASCADE`); käyttäjän poisto poistaa hänen
luomansa lemmikit ja ilmoitustilaukset.

---

## 6. Rajapinnat (yleiskuvaus)

Frontend keskustelee vain backendin kanssa REST- ja WebSocket-rajapinnoilla. Tuotannossa nginx
välittää `/api/*`-kutsut backendille.

| Alue | Päätepisteet |
|---|---|
| Tunnistautuminen | `POST /auth/register`, `/auth/login`, `/auth/logout`, `/auth/reset-password`; `GET /auth/session`, `GET/PATCH/DELETE /auth/me` |
| Lemmikit | `GET/POST /pets`, `GET/PATCH/DELETE /pets/:petId` |
| Jäsenet | `GET/POST /pets/:petId/members`, `PATCH/DELETE /pets/:petId/members/:memberId`, `POST /pet-memberships/claim` |
| Merkinnät | `GET/POST /pets/:petId/entries`, `GET/PATCH/DELETE /pets/:petId/entries/:entryId` |
| Merkinnän kuvat | `POST/GET/DELETE` kuville merkinnän alla; `GET /storage/image` |
| Ruokaopas | `GET/PUT /pets/:petId/food-guide` |
| Push | `GET /push/public-key`, `POST/DELETE /push/subscribe` |
| Muut | `GET /health`, WebSocket-yhteys reaaliaikaisille päivityksille |

---

## 7. Ulkoiset riippuvuudet ja ympäristö

| Palvelu | Käyttö | Pakollisuus |
|---|---|---|
| PostgreSQL 16 | Tietokanta | Pakollinen |
| Brevo | Salasanan palautussähköpostit | Pakollinen tuotannossa |
| Backblaze B2 | Kuvien tallennus | Valinnainen (vaihtoehto: paikallinen levy + pysyvä volyymi) |
| Web Push / VAPID | Push-ilmoitukset | Valinnainen |
| Docker, nginx, Coolify | Ajoympäristö ja julkaisu | Pakollinen tuotannossa (Coolify dev-ympäristössä) |

Tekniikat: React 18 + TypeScript + Vite + Tailwind (frontend), Fastify 5 + Drizzle ORM (backend).

---

## 8. Avoimet kysymykset ja tunnetut rajoitteet

1. **Offline-kuvat** – kuvien lisäys offline-tilassa on estetty (ei jonoteta). Halutaanko tuki jatkossa?
2. **Suorituskykytavoitteet** – mitattavia tavoitteita (latausaika, samanaikaisten käyttäjien määrä) ei ole määritelty.
3. **Tuetut selaimet** – tarkka tukimatriisi puuttuu.
4. **Kielet** – onko tarkoitus lisätä muita kieliä kuin suomi ja englanti?
5. **Tietojen vienti** – tietojen kopio pyydetään nyt sähköpostilla; halutaanko itsepalveluna toteutettu vienti (esim. CSV/JSON)?
6. **Muistutukset muille lajeille** – kakkamuistutus koskee vain kissoja ja koiria; halutaanko muita muistutuksia (lääkitys, rokotukset, punnitus)?
7. **Tapahtumahistoria** – merkinnän muokkaushistoriaa ei tallenneta; tarvitaanko sitä jaetuissa lemmikeissä?
8. **Salasanan palautuksen ja kirjautumisen väärinkäytön esto** – tarvitaanko kirjautumisyritysten rajoitus (rate limiting) tai kaksivaiheinen tunnistus?
9. **Dokumentaation ajantasaisuus** – `README.md` ei vielä mainitse jaettuja lemmikkejä (jäsenyydet) ja push-ilmoituksia ominaisuuslistassaan.

---

## 9. Hyväksymiskriteerit (yläkäsitteet)

Sovelluksen katsotaan täyttävän vaatimukset, kun:

1. Uusi käyttäjä voi rekisteröityä, luoda lemmikin, kirjata merkinnän kuvineen ja nähdä sen tilastoissa.
2. Toinen käyttäjä voidaan kutsua lemmikin muokkaajaksi tai katselijaksi, ja hänen oikeutensa vastaavat taulukkoa 2.2.
3. Merkinnän tekeminen offline-tilassa onnistuu ja se synkronoituu yhteyden palatessa ilman datahävikkiä.
4. Kissan tai koiran kakkamuistutus tulee sovelluksessa ja (sallittaessa) push-ilmoituksena.
5. Tulostettava eläinlääkäriraportti voidaan tuottaa.
6. Tilin poisto poistaa käyttäjän tiedot kokonaan.
7. Kaikki automaattiset testit (`npm test` frontendissä ja backendissä) menevät läpi.
