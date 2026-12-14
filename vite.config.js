import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import path from 'path'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  resolve: { alias: { '@': path.resolve(__dirname, './src') } },
  server: {
    proxy: { '/api': { target: 'http://localhost:3001', changeOrigin: true } },
  },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 600,
    rollupOptions: {
      output: {
        // Function form (not the object form): with named entry lists,
        // shared transitive deps were pulled into whichever chunk Rollup
        // picked first, producing a circular chunk (query -> ui -> query).
        // Assigning every node_modules module explicitly keeps the graph
        // acyclic: query/ui/app all depend on vendor, never on each other.
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined;
          if (id.includes('katex')) return 'katex';
          if (id.includes('@tanstack/')) return 'query';
          if (id.includes('framer-motion') || id.includes('lucide-react')) return 'ui';
          return 'vendor';
        },
      },
    },
  },
});
