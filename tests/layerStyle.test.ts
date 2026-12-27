import { describe, expect, it } from 'vitest';
import { MAPS, layerSvg } from '../src/maps';
import { INTERACTIVE, MAP_LAYERS, gradeSvg, styleOf, type MapLayer } from '../src/render/layerStyle';
import { THEMES } from '../src/terrain/themes';

const LAYERS: MapLayer[] = ['sky', 'far', 'near', 'back', 'terrain', 'decor'];
const parts = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);

describe('map layers', () => {
  it('no map colour is stronger or brighter than its layer allows, so white and vivid colours stay free', async () => {
    for (const m of MAPS) for (const layer of LAYERS) {
      const st = styleOf(layer, m.id), svg = gradeSvg((await layerSvg(m.id, layer))!, layer, THEMES[m.theme], m.id);
      for (const hex of new Set(svg.match(/#[0-9a-f]{6}(?=")/g))) {
        const c = parts(hex), top = Math.max(...c);
        expect(top, `${m.id} ${layer} ${hex}`).toBeLessThanOrEqual(st.maxLight + 0.01);
        expect(top - Math.min(...c), `${m.id} ${layer} ${hex}`).toBeLessThanOrEqual(st.maxColor + 0.01);
      }
      expect(svg).not.toContain('LINE');
    }
  });

  it('backgrounds have no dark outlines, and the ground has half the outline of a character', () => {
    const line = '<svg viewBox="0 0 9 9"><path d="M0 0" fill="#ff0000" stroke="#2a1a2e" stroke-width="8.0"/></svg>';
    expect(gradeSvg(line, 'far', THEMES.snow)).toContain('stroke="none"');
    expect(gradeSvg(line, 'terrain', THEMES.snow)).toContain(`stroke-width="${(MAP_LAYERS.terrain.outline * 2).toFixed(2)}"`);
    expect(MAP_LAYERS.terrain.outline).toBeLessThanOrEqual(INTERACTIVE.outline / 2);
  });
});
