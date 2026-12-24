import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { mapMask } from './scripts/vite-map-mask.ts';

// `npm run build` -> normal multi-file build in dist/
// `npm run build:single` -> one self-contained dist/index.html (handy for sharing)
export default defineConfig(({ mode }) => ({
  base: './',
  plugins: mode === 'single' || mode === 'anim-test' || mode === 'rope-test' ? [mapMask(), viteSingleFile()] : [mapMask()],
  // `npm run build:anim-test` -> the character animation test page, one self-contained file
  // `npm run build:rope-test` -> the game opening in the rope practice level, one self-contained file
  build: mode === 'anim-test' ? { target: 'es2022', outDir: 'dist-anim', rollupOptions: { input: 'anim-test.html' } } : { target: 'es2022', outDir: mode === 'rope-test' ? 'dist-rope' : 'dist' },
  test: { environment: 'node' },
}));
