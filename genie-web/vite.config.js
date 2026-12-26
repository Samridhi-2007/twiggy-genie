import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  return {
    plugins: [react()],
    cacheDir: process.env.TWIGGY_VITE_CACHE_DIR || undefined,
    server: {
      proxy: {
        '/genie-api': {
          target: env.GENIE_PROXY_TARGET || 'http://localhost:3002',
          changeOrigin: true,
          rewrite: path => path.replace(/^\/genie-api/, ''),
        },
        '/api': { target: env.COMMERCE_PROXY_TARGET || 'http://localhost:8080', changeOrigin: true },
      },
    },
  }
})
