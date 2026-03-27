# Vaihe 1: build
FROM node:20-alpine AS build

WORKDIR /app

COPY package.json package-lock.json* ./
RUN npm ci

COPY . .

# --- TÄMÄ ON MUUTOS ---
# Otetaan Sliplanen Environment Variables vastaan build-argumentteina
ARG VITE_SUPABASE_URL
ARG VITE_SUPABASE_ANON_KEY
ARG VITE_SUPABASE_IMAGE_BUCKET

# Muutetaan argumentit ympäristömuuttujiksi, joita Vite osaa lukea
ENV VITE_SUPABASE_URL=$VITE_SUPABASE_URL
ENV VITE_SUPABASE_ANON_KEY=$VITE_SUPABASE_ANON_KEY
ENV VITE_SUPABASE_IMAGE_BUCKET=$VITE_SUPABASE_IMAGE_BUCKET
# ----------------------

RUN npm run build

# Vaihe 2: tuotanto
FROM nginx:alpine

COPY --from=build /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]