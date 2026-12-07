# 💻 Local Development

Everything runs on your machine — you only need the backend (`server/`) and a local Postgres, not Coolify, Brevo or Backblaze. **Prerequisites:** Node.js 20+, npm, and Docker (or a local Postgres 16).

```bash
# 1) Postgres (skip if one already listens on localhost:5432)
docker run -d --name pet-ponderings-db -p 5432:5432 \
  -e POSTGRES_USER=postgres -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=pet_ponderings \
  postgres:16-alpine

# 2) Backend → http://localhost:3001 (details in server/README.md)
cd server
cp .env.example .env   # PowerShell: Copy-Item .env.example .env
npm install
npm run db:migrate
npm run dev

# 3) Frontend → http://localhost:5173 (second terminal, repo root)
npm install
echo "VITE_API_URL=http://localhost:3001" > .env
npm run dev
```

In `server/.env`, set `JWT_SECRET` to any random string of 16+ characters and `EXPOSE_PASSWORD_RESET_TOKEN=true` (otherwise the server requires `BREVO_API_KEY`; never enable it in production). Other defaults work as-is. If your database differs, adjust `DATABASE_URL` (see [`server/README.md`](../server/README.md#reaching-the-database-database_url)).

Open the frontend at exactly the address in `CORS_ORIGIN` (`localhost` and `127.0.0.1` are different origins, so the session cookie breaks). Create an account from the login screen. Re-run `npm run db:migrate` in `server/` after pulling new files under `server/drizzle/`.

**Before opening a PR:**

```bash
npm test && npm run build   # frontend: mocked API, no backend needed
cd server && npm test       # backend: uses its own pet_ponderings_test database
```

Other scripts: `npm run preview` (preview the production build) and `npm run test:watch`.

**Troubleshooting:** a `BREVO_API_KEY` error on startup means `EXPOSE_PASSWORD_RESET_TOKEN` isn't `true`; `ECONNREFUSED` on 5432 means Postgres isn't running (`docker start pet-ponderings-db`); instant logout or CORS errors mean a wrong origin or `COOKIE_SECURE=true` over http; wrong API target means restart `npm run dev` after changing `VITE_API_URL`.
