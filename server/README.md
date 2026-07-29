# pet-ponderings backend (Vaihe 1)

Fastify + TypeScript + Drizzle ORM -backend, joka tulee korvaamaan Supabasen.
Ks. `docs/SUPABASE_MIGRATION_PLAN.md`. Tässä vaiheessa backend ei ole vielä
kytketty frontendiin — se on testattavissa suoraan HTTP-kutsuilla.

## Kehitys

```bash
cd server
cp .env.example .env   # täytä DATABASE_URL ja JWT_SECRET
npm install
npm run db:migrate     # ajaa Drizzle-migraatiot kohdetietokantaan
npm run dev             # käynnistää palvelimen osoitteeseen http://localhost:3001
```

## Endpointit

- `GET /health` — terveystarkistus
- `POST /auth/register` — `{ email, password }`
- `POST /auth/login` — `{ email, password }`
- `POST /auth/logout`
- `POST /auth/reset-password` — `{ email }` aloittaa resetin, `{ token, password }`
  vaihtaa salasanan
- `GET /auth/session` — palauttaa kirjautuneen käyttäjän evästeen perusteella
  (`{ user: null }` jos ei kirjautunut)
- `GET /auth/me` — kuten `/auth/session`, mutta vaatii kirjautumisen (401 jos ei)

Kirjautuminen tallennetaan JWT:nä httpOnly-evästeeseen (`pp_session`).

Reset-tokenia ei lokiteta eikä tallenneta selkokielisenä minnekään — vain sen
bcrypt-hash päätyy tietokantaan. Sähköpostilähetys puuttuu vielä (vaihe 3+);
paikallista kehitystä/testejä varten `EXPOSE_PASSWORD_RESET_TOKEN=true` saa
`/auth/reset-password`-vastauksen kaikumaan tokenin takaisin pyynnön
tekijälle. Pidä tämä pois päältä tuotannossa.

## Testit

```bash
npm test
```

Testit ajavat Drizzle-migraatiot erilliseen `pet_ponderings_test`-tietokantaan
(oletusarvo, ylikirjoitettavissa `TEST_DATABASE_URL`-muuttujalla) ja tyhjentävät
taulut jokaisen testin jälkeen. Vaatii saman paikallisen Postgresin kuin
`db:migrate`.

## Skeema

`src/db/schema.ts` sisältää Drizzle-skeeman tauluille `users`, `pets`,
`pet_members`, `entries` ja `food_guide`, johdettuna nykyisistä
`supabase/migrations/*.sql`-tiedostoista. `users`-taulu korvaa Supabasen
`auth.users`-taulun.
