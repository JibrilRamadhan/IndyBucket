import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  optimizeDeps: {
    include: ['tslib']
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('motion/react') || id.includes('motion/dist')) return 'motion';
          if (id.includes('@splidejs'))     return 'splide';
          if (id.includes('lucide-react')) return 'icons';
          if (id.includes('react-router-dom')) return 'router';
          if (id.includes('@supabase'))    return 'supabase';
        }
      }
    }
  }
})

