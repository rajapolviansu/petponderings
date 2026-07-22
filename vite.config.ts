/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['favicon.svg', 'icon-192x192.svg', 'icon-512x512.svg'],
        manifest: {
          name: 'Pet Ponderings - Lemmikkipäiväkirja',
          short_name: 'PetPonder',
          description:
            'Sulava päiväkirja kaikille lemmikeillesi: syöminen, juominen, paino, pituus, lepo ja hoitotapahtumat samassa näkymässä.',
          start_url: '/',
          display: 'standalone',
          background_color: '#ffffff',
          theme_color: '#4ade80',
          icons: [
            { src: '/icon-192x192.svg', sizes: '192x192', type: 'image/svg+xml', purpose: 'any' },
            { src: '/icon-512x512.svg', sizes: '512x512', type: 'image/svg+xml', purpose: 'any' }
          ]
        },
        workbox: {
          navigateFallback: '/index.html',
          runtimeCaching: [
            {
              // NOTE: urlPattern functions are serialized via Function#toString() by workbox-build,
              // so they must be self-contained — no references to outer-scope variables (closures
              // are silently dropped, turning any captured value into `undefined` at runtime).
              urlPattern: ({ url }) => url.pathname.includes('/rest/v1/'),
              handler: 'NetworkFirst',
              options: {
                cacheName: 'supabase-api',
                networkTimeoutSeconds: 4,
                expiration: { maxEntries: 200, maxAgeSeconds: 60 * 60 * 24 * 3 },
                cacheableResponse: { statuses: [0, 200] }
              }
            },
            {
              urlPattern: ({ url }) => url.pathname.includes('/storage/v1/object/'),
              handler: 'CacheFirst',
              options: {
                cacheName: 'supabase-images',
                expiration: { maxEntries: 200, maxAgeSeconds: 60 * 60 * 24 * 30 },
                cacheableResponse: { statuses: [0, 200] }
              }
            }
          ]
        }
      })
    ],
    // Salli sekä VITE_* että SUPABASE_* (.env) — oletuksena Vite näyttää vain VITE_-muuttujat.
    envPrefix: ['VITE_', 'SUPABASE_'],
    test: {
      globals: true,
      environment: 'jsdom',
      setupFiles: './src/test/setup.ts',
      css: true,
    },
  }
})
