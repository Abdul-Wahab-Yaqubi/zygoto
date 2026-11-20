import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const here = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  resolve: {
    alias: [
      {
        find: '@devvit/web/server',
        replacement: path.resolve(here, 'devvit-shim.ts'),
      },
    ],
  },
  build: {
    ssr: path.resolve(here, 'server.ts'),
    outDir: path.resolve(here, 'dist'),
    emptyOutDir: true,
    target: 'node22',
    sourcemap: false,
    rollupOptions: {
      output: { format: 'es' },
    },
  },
  logLevel: 'warn',
});
