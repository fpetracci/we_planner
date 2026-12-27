import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
export default defineConfig({
  base: './', // works under any sub-path
  server: {
    // In development PocketBase runs separately (docker compose); forward API calls to it
    // so the app talks to "/api" exactly like in production, where PocketBase serves both.
    proxy: { '/api': 'http://127.0.0.1:8090' },
  },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      workbox: {
        // The service worker answers page loads with the cached app; never do that for the
        // API or the PocketBase admin dashboard, which live on the same address.
        navigateFallbackDenylist: [/^\/api\//, /^\/_\//],
      },
      manifest: {
        name: 'Weekend Planner',
        short_name: 'Weekends',
        description: 'Plan our weekends together',
        theme_color: '#ff5c8a',
        background_color: '#f6f5f2',
        display: 'standalone',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
})
