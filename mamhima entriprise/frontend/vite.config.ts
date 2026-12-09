import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': {
        // Backend address for the dev server; override with API_PROXY_TARGET when the backend is not on port 8080.
        target: process.env.API_PROXY_TARGET ?? 'http://localhost:8080',
        // The browser talks to this dev server only, so the Origin header is dropped to keep requests same-origin for the API's CORS check.
        configure: (proxy) => { proxy.on('proxyReq', (proxyReq) => proxyReq.removeHeader('origin')) },
      },
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id: string) {
          if (!id.includes('node_modules')) return undefined
          if (id.includes('recharts') || id.includes('d3-') || id.includes('victory-vendor')) return 'charts'
          if (id.includes('@mui') || id.includes('@emotion')) return 'mui'
          if (id.includes('react-router') || id.includes('react-dom') || id.includes('/react/') || id.includes('scheduler')) return 'react'
          return undefined
        },
      },
    },
  },
})
