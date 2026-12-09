/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import { configDefaults } from 'vitest/config'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      VitePWA({
        registerType: 'autoUpdate',
        includeAssets: ['favicon.svg', 'icon-192x192.svg', 'icon-512x512.svg', 'icon-192x192.png', 'icon-512x512.png'],
        manifest: {
          name: 'Pet Ponderings - Lemmikkipäiväkirja',
          short_name: 'PetPonder',
          description:
            'Sulava päiväkirja kaikille lemmikeillesi: syöminen, juominen, paino, pituus, lepo ja hoitotapahtumat samassa näkymässä.',
          start_url: '/',
          display: 'standalone',
          background_color: '#ece6db',
          theme_color: '#ece6db',
          icons: [
            { src: '/icon-192x192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
            { src: '/icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
            { src: '/icon-512x512.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' }
          ]
        },
        workbox: {
          navigateFallback: '/index.html',
          // Adds the push/notificationclick listeners from public/push-sw.js
          // to the generated service worker, so poop-reminder push
          // notifications (server/src/jobs/poopReminderJob.ts) can be shown
          // and clicked even while the app is closed.
          importScripts: ['push-sw.js']
        }
      })
    ],
    // Allow VITE_* variables — by default Vite only exposes VITE_ variables.
    envPrefix: 'VITE_',
    test: {
      globals: true,
      environment: 'jsdom',
      setupFiles: './src/test/setup.ts',
      css: true,
      // The backend has its own vitest.config.ts (own env/db setup) run via
      // `cd server && npm test` — the root suite must not pick up its test
      // files too, since it lacks that setup.
      exclude: [...configDefaults.exclude, 'server/**'],
    },
  }
})
