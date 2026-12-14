import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import path from 'path'
import { execSync } from 'child_process'

// Build id baked into the bundle (__APP_VERSION__) AND emitted as
// /version.json by the same build. The running app compares the two
// (no-store) and reloads once if they differ — a stale cached bundle
// can never survive a deploy. Git short hash in the repo; timestamp
// fallback outside a checkout.
function buildVersion() {
  if (process.env.APP_VERSION) return process.env.APP_VERSION;
  try {
    return execSync('git rev-parse --short HEAD', { stdio: ['ignore', 'pipe', 'ignore'] })
      .toString().trim();
  } catch {
    return `build-${Date.now()}`;
  }
}
const APP_VERSION = buildVersion();
const versionJsonPlugin = {
  name: 'alpha-study-version-json',
  generateBundle() {
    this.emitFile({
      type: 'asset',
      fileName: 'version.json',
      source: JSON.stringify({ version: APP_VERSION, builtAt: new Date().toISOString() }),
    });
  },
};

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), versionJsonPlugin],
  define: { __APP_VERSION__: JSON.stringify(APP_VERSION) },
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
