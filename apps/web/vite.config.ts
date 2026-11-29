import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
  },
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name(moduleId) {
                const normalized = moduleId.replace(/\\/g, '/')
                if (!normalized.includes('/node_modules/')) {
                  return null
                }
                if (
                  normalized.includes('/node_modules/recharts/') ||
                  normalized.includes('/node_modules/d3-') ||
                  normalized.includes('/node_modules/victory-vendor/') ||
                  normalized.includes('/node_modules/decimal.js-light/') ||
                  normalized.includes('/node_modules/eventemitter3/')
                ) {
                  return 'vendor-charts'
                }
                if (
                  normalized.includes('/node_modules/react/') ||
                  normalized.includes('/node_modules/react-dom/') ||
                  normalized.includes('/node_modules/react-router') ||
                  normalized.includes('/node_modules/scheduler/')
                ) {
                  return 'vendor-react'
                }
                if (
                  normalized.includes('/node_modules/lucide-react/') ||
                  normalized.includes('/node_modules/axios/')
                ) {
                  return 'vendor-ui'
                }
                return null
              },
            },
          ],
        },
      },
    },
  },
})
