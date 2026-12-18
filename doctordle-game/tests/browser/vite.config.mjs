import { defineConfig } from 'vite'
import { resolve } from 'node:path'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
export default defineConfig({
  root: resolve(import.meta.dirname),
  plugins: [react(), tailwindcss()],
  resolve: { alias: { '@clerk/clerk-react': resolve(import.meta.dirname, 'clerk-stub.ts') } },
  server: {
    host: '127.0.0.1',
    port: 4173,
    strictPort: true,
  },
})
