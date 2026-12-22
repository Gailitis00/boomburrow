import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// `npm run build` -> normal multi-file build in dist/
// `npm run build:single` -> one self-contained dist/index.html (handy for sharing)
export default defineConfig(({ mode }) => ({
  base: './',
  plugins: mode === 'single' ? [viteSingleFile()] : [],
  build: { target: 'es2022', outDir: 'dist' },
  test: { environment: 'node' },
}));
