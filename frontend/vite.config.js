import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Dev proxy: /api calls are forwarded to the Flask backend on :5000
export default defineConfig({
  plugins: [react()],
  server: {
    host: '0.0.0.0',
    allowedHosts: true,
    strictPort: true,
    port: 3000,
    proxy: {
      '/api': { target: 'http://localhost:5000', changeOrigin: true },
    },
  },
})
