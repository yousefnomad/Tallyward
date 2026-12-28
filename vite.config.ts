import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Tallyward is a local-first static app: no server, no network calls, no secrets.
export default defineConfig({
  base: './',
  plugins: [react()],
  test: {
    include: ['src/**/*.test.ts'],
    environment: 'node',
  },
})
