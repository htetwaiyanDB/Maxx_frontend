import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', ['VITE_', 'NEXT_PUBLIC_'])
  const backend = (env.VITE_MEDUSA_BACKEND_URL || 'http://localhost:9000').replace(/\/$/, '')
  return {
    plugins: [react()],
    envPrefix: ['VITE_', 'NEXT_PUBLIC_'],
    server: {
      proxy: {
        '/store': { target: backend, changeOrigin: true },
        '/auth': { target: backend, changeOrigin: true },
      },
    },
  }
})
