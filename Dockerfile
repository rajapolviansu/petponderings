# Stage 1: build
FROM node:20-alpine AS build

WORKDIR /app

COPY package.json package-lock.json* ./
RUN npm ci

COPY . .

# Sliplane's Environment Variables are received as build arguments.
# VITE_API_URL points at the in-house backend — without it the build falls back
# to http://localhost:3001 and login will not work in the published bundle.
# "/api" (the docker-compose.yml default) is a same-origin, relative base:
# nginx.conf reverse-proxies /api/* to the backend, so no separate public
# backend origin is needed. Use an absolute URL only if frontend and backend
# are deployed on separate origins.
ARG VITE_API_URL
ARG VITE_SUPABASE_URL
ARG VITE_SUPABASE_ANON_KEY

# Turn the arguments into environment variables that Vite can read
ENV VITE_API_URL=$VITE_API_URL
ENV VITE_SUPABASE_URL=$VITE_SUPABASE_URL
ENV VITE_SUPABASE_ANON_KEY=$VITE_SUPABASE_ANON_KEY

RUN npm run build

# Stage 2: production
FROM nginx:alpine

COPY --from=build /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]