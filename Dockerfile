# Frontend resource: builds the Vite bundle and serves it with nginx, which
# also reverse-proxies /api/* to the backend so the browser only ever talks to
# one origin. Deployable on its own — see "Split into separate Coolify
# resources" in README.md — or as the `nginx` service of docker-compose.yml.

# Stage 1: build
FROM node:20-alpine AS build

WORKDIR /app

COPY package.json package-lock.json* ./
RUN npm ci

COPY . .

# Coolify's Environment Variables are received as build arguments.
# VITE_API_URL points at the in-house backend — without it the build falls back
# to http://localhost:3001 and login will not work in the published bundle.
# "/api" (the docker-compose.yml default) is a same-origin, relative base:
# nginx.conf.template reverse-proxies /api/* to the backend, so no separate
# public backend origin is needed — that stays true when the backend is its own
# Coolify resource, because nginx does the crossing, not the browser. Use an
# absolute URL only if you deliberately want the browser to call the backend
# directly, which brings CORS_ORIGIN and the SameSite=Lax cookie constraint
# back into play (README.md).
ARG VITE_API_URL

# Turn the argument into an environment variable that Vite can read. Fail loudly
# instead of silently building a bundle whose API base is baked in as "" (which
# falls back to http://localhost:3001 at runtime) — see VITE_API_URL above.
RUN test -n "$VITE_API_URL" || (echo "VITE_API_URL build argument is required" >&2 && exit 1)
ENV VITE_API_URL=$VITE_API_URL

RUN npm run build

# Stage 2: production
FROM nginx:alpine

COPY --from=build /app/dist /usr/share/nginx/html

# A template, not a finished config: nginx's entrypoint runs envsubst over
# /etc/nginx/templates/*.template at startup and writes the result to
# /etc/nginx/conf.d/default.conf, which is what makes the backend's address a
# runtime setting instead of something baked into the image.
COPY nginx.conf.template /etc/nginx/templates/default.conf.template

# Restricts substitution to BACKEND_* so nginx's own runtime variables ($host,
# $http_upgrade, $uri, …) are left alone. Without it envsubst would also
# rewrite any coincidentally-named environment variable in the config.
ENV NGINX_ENVSUBST_FILTER=BACKEND_

# Where /api/* is proxied. Defaults to the docker-compose.yml service so a
# local `docker compose up --build` needs no configuration at all.
#
# As a standalone Coolify resource, point it at the backend resource's public
# FQDN, e.g. BACKEND_URL=https://api.example.com. BACKEND_HOST must then be
# that FQDN's hostname *without scheme or path* — it becomes the Host header,
# which is how Coolify's Traefik picks the right router (see
# nginx.conf.template). Keep the two in sync; a mismatch shows up as every
# /api call 404ing while the backend itself is healthy.
ENV BACKEND_URL=http://backend:3001
ENV BACKEND_HOST=backend:3001

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
