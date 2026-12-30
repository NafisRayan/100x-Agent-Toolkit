// One self-contained index.html that runs from file:// (no external requests), like The Golden Line.
import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  root: path.join(root, 'src'),
  base: './',
  plugins: [viteSingleFile()],
  logLevel: 'warn',
  build: {
    target: 'esnext',
    outDir: path.join(root, 'dist'),
    emptyOutDir: true,
    assetsInlineLimit: 100000000,
    chunkSizeWarningLimit: 8000,
    modulePreload: false,
  },
});
