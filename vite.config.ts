import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { mapMask } from './scripts/vite-map-mask.ts';

// `npm run build` -> normal multi-file build in dist/
// `npm run build:single` -> one self-contained dist/index.html (handy for sharing)
export default defineConfig(({ mode }) => ({
  base: './',
  plugins: mode === 'single' || mode === 'anim-test' || mode === 'rope-test' || mode === 'barrel-test' || mode === 'backflip-test' || mode === 'meteor-test' || mode === 'special-test' || mode === 'maps-test' || mode === 'weapon-test' || mode === 'results-test' ? [mapMask(), viteSingleFile()] : [mapMask()],
  // `npm run build:anim-test` -> the character animation test page, one self-contained file
  // `npm run build:rope-test` -> the game opening in the rope practice level, one self-contained file
  // `npm run build:barrel-test` -> the same for the barrel test level
  // `npm run build:backflip-test` -> the same for the backflip test level
  // `npm run build:meteor-test` -> the same for the meteor test level
  // `npm run build:special-test` -> the same for the chest weapon test level
  // `npm run build:maps-test` -> the game opening with a choice of the "giant object" maps, one self-contained file
  // `npm run build:weapon-test` -> the weapon test page, one self-contained file
  // `npm run build:results-test` -> the victory and defeat screens with buttons to replay them, one self-contained file
  build: mode === 'results-test' ? { target: 'es2022', outDir: 'dist-results', rollupOptions: { input: 'results-test.html' } } : mode === 'weapon-test' ? { target: 'es2022', outDir: 'dist-weapon', rollupOptions: { input: 'weapon-test.html' } } : mode === 'anim-test' ? { target: 'es2022', outDir: 'dist-anim', rollupOptions: { input: 'anim-test.html' } } : { target: 'es2022', outDir: mode === 'rope-test' ? 'dist-rope' : mode === 'barrel-test' ? 'dist-barrel' : mode === 'backflip-test' ? 'dist-backflip' : mode === 'meteor-test' ? 'dist-meteor' : mode === 'maps-test' ? 'dist-maps' : 'dist' },
  test: { environment: 'node' },
}));
