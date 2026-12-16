import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

const port = Number(process.env.PORT) || 5173
const backendUrl = process.env.BACKEND_URL || 'https://bank-management-system-backend-qey7.onrender.com'

export default defineConfig({
  plugins: [react()],
  server: {
    host: '0.0.0.0',
    port,
    strictPort: true,
    allowedHosts: ['bank-management-system-19dp.onrender.com', '.onrender.com'],
    proxy: {
      '/api': {
        target: backendUrl,
        changeOrigin: true,
        secure: true,
      },
      '/health': {
        target: backendUrl,
        changeOrigin: true,
        secure: true,
      },
      '/ready': {
        target: backendUrl,
        changeOrigin: true,
        secure: true,
      },
    },
  },
  preview: {
    host: '0.0.0.0',
    port,
    strictPort: true,
    allowedHosts: ['bank-management-system-19dp.onrender.com', '.onrender.com'],
  },
  build: {
    outDir: 'dist',
    sourcemap: true,
  },
})