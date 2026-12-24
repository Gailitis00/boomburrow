/**
 * Vite plugin: `import mask from './terrain.png?mask'` gives the picture's solid pixels as a short string (run lengths,
 * starting with air, base 36). The collision map is read from the PNG at build time, so it is there at once, the same in
 * every browser, and the tests can load it too. `terrain/mask.ts` unpacks it.
 */
import { readFileSync } from 'node:fs';
import { PNG } from 'pngjs';
import type { Plugin } from 'vite';

export function packMask(file: string): string {
  const { width, height, data } = PNG.sync.read(readFileSync(file));
  const runs: number[] = [];
  let on = false, n = 0;
  for (let i = 0; i < width * height; i++) {
    const solid = data[i * 4 + 3] > 127;
    if (solid !== on) { runs.push(n); on = solid; n = 0; }
    n++;
  }
  runs.push(n);
  return runs.map((r) => r.toString(36)).join(' ');
}

export function mapMask(): Plugin {
  return {
    name: 'map-mask', enforce: 'pre',
    load(id) {
      if (!id.endsWith('.png?mask')) return null;
      const file = id.slice(0, -5);
      this.addWatchFile(file);
      return `export default ${JSON.stringify(packMask(file))}`;
    },
  };
}
