import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      // Proxy /api/* → Express backend during local development.
      // When VITE_API_BASE_URL is set (Cloudflare Tunnel), the
      // frontend calls the tunnel URL directly and this proxy is bypassed.
      '/api': {
        target: 'http://localhost:3001',
        changeOrigin: true,
        secure: false,
      },
    },
  },
})
