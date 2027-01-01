import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // The API runs separately in development (`bun run dev` in backend/, port 3000);
    // in production both share one origin, so the app always calls relative `/api` URLs.
    proxy: { '/api': 'http://localhost:3000' },
  },
})
