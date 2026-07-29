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
- `POST /auth/reset-password` — `{ email }` aloittaa resetin (token lokitetaan
  toistaiseksi, kunnes sähköpostilähetys toteutetaan), `{ token, password }`
  vaihtaa salasanan
- `GET /auth/session` — palauttaa kirjautuneen käyttäjän evästeen perusteella
  (`{ user: null }` jos ei kirjautunut)

Kirjautuminen tallennetaan JWT:nä httpOnly-evästeeseen (`pp_session`).

## Skeema

`src/db/schema.ts` sisältää Drizzle-skeeman tauluille `users`, `pets`,
`pet_members`, `entries` ja `food_guide`, johdettuna nykyisistä
`supabase/migrations/*.sql`-tiedostoista. `users`-taulu korvaa Supabasen
`auth.users`-taulun.
