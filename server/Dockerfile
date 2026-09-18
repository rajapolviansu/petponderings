# syntax=docker/dockerfile:1

# ---------------------------------------------------------------------------
# Stage 1: build — compiles TypeScript to dist/ with the full dependency tree
# ---------------------------------------------------------------------------
FROM node:20-alpine AS build

WORKDIR /app

# Manifests first so the dependency layer is only rebuilt when they change.
COPY package.json package-lock.json ./
RUN npm ci

COPY tsconfig.json ./
COPY src ./src
RUN npm run build

# ---------------------------------------------------------------------------
# Stage 2: runtime — production dependencies + the compiled output only
# ---------------------------------------------------------------------------
FROM node:20-alpine AS runtime

WORKDIR /app

ENV NODE_ENV=production

# Runtime dependencies only: typescript, tsx, drizzle-kit and vitest stay
# behind in the build stage.
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY --from=build /app/dist ./dist

# Drizzle SQL migrations + journal. runMigrations() reads "./drizzle" relative
# to the process cwd (src/db/migrate.ts), i.e. this WORKDIR. tsc emits
# dist/db/migrate-cli.js, so `npm run db:migrate:prod` applies migrations from
# this image without tsx, which is a devDependency:
#   docker run --rm --env-file server/.env <image> npm run db:migrate:prod
COPY drizzle ./drizzle

# Applies those migrations on startup and then execs the CMD below — the
# backend has no separate migration step to depend on, so it runs them itself
# before serving traffic; see the script's own header. chmod here rather than
# relying on the checked-in file mode, which does not survive a clone on
# Windows.
COPY docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh
RUN chmod +x /usr/local/bin/docker-entrypoint.sh

# Entry images are written to the local filesystem by default
# (src/lib/imageStorage.ts). Mount a volume here — without one every uploaded
# image is lost on redeploy — or set STORAGE_PROVIDER=b2 (+ the B2_* vars) at
# runtime to store images in Backblaze B2 instead, which needs no volume.
ENV STORAGE_DIR=/app/uploads
RUN mkdir -p /app/uploads && chown -R node:node /app/uploads
VOLUME ["/app/uploads"]

# Drop root. `node` (uid/gid 1000) ships with the base image. A host bind mount
# on /app/uploads must be writable by uid 1000, or the container cannot save
# images; a named/anonymous volume inherits the ownership set above.
USER node

# env.ts defaults PORT to 3001 and index.ts already binds 0.0.0.0, so no HOST
# variable is needed. EXPOSE cannot read a runtime override, so it documents
# the default; the healthcheck below follows $PORT wherever it is pointed.
ENV PORT=3001
EXPOSE 3001

# GET /health (src/routes/health.ts) returns {"status":"ok"}. Uses node's
# global fetch rather than curl/wget so nothing extra has to be installed.
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3001)+'/health').then(r=>r.json()).then(b=>process.exit(b.status==='ok'?0:1)).catch(()=>process.exit(1))"

ENTRYPOINT ["/usr/local/bin/docker-entrypoint.sh"]

# Equivalent to `npm start`, but exec'd directly: npm as PID 1 would not
# forward SIGTERM to node, so the container would never shut down cleanly.
# The entrypoint's final `exec "$@"` preserves that — node still ends up as
# PID 1, with no shell left in between to swallow signals.
CMD ["node", "dist/index.js"]
