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
# nginx.conf reverse-proxies /api/* to the backend, so no separate public
# backend origin is needed. Use an absolute URL only if frontend and backend
# are deployed on separate origins.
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
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]