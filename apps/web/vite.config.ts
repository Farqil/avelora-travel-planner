import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// The dev server forwards /api and /uploads to the NestJS API, so the browser sees one origin.
// That keeps the refresh-token cookie same-site and avoids CORS issues in development.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://localhost:3000',
      '/uploads': 'http://localhost:3000',
    },
  },
})
