/** The puddles of a map and the drops that fall into them. Drawn in front of the characters, so their feet are under water. */
import type { GameMap } from '../maps';
import type { TerrainMask } from '../terrain/mask';
import { waterSheets } from '../game/puddles';

/** seconds between two drops, and how long one falls */
const EVERY = 1.5, FALL = 0.45;

export function drawPuddles(g: CanvasRenderingContext2D, map: GameMap, t: TerrainMask, color: string, time: number): void {
  const ink = map.ink ?? '#2a1a2e';
  for (const p of map.puddles ?? []) {
    const sheets = waterSheets(t, p);
    g.save();
    g.lineJoin = g.lineCap = 'round';
    for (const s of sheets) {
      const a = s[0][0] - 3, b = s[s.length - 1][0] + 3;
      g.beginPath(); g.moveTo(b, p.y); g.lineTo(a, p.y);
      for (const [x, d] of s) g.lineTo(x, p.y + d + 1);
      g.closePath();
      g.globalAlpha = 0.82; g.fillStyle = color; g.fill();
      g.globalAlpha = 1; g.strokeStyle = ink; g.lineWidth = 3; g.beginPath(); g.moveTo(a, p.y); g.lineTo(b, p.y); g.stroke();
      if (b - a > 40) { g.strokeStyle = '#ffffff'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(a + 12, p.y + 4); g.lineTo(a + 12 + (b - a) * 0.3, p.y + 4); g.moveTo(b - 22, p.y + 4); g.lineTo(b - 14, p.y + 4); g.stroke(); }
    }
    const [dx, dy] = p.drip, k = time % EVERY, wet = sheets.some((s) => s[0][0] <= dx && s[s.length - 1][0] >= dx);
    let end = p.y;
    if (!wet) while (end < t.height && !t.isSolid(dx, end)) end++;
    const drop = (y: number, s: number) => {
      g.beginPath(); g.moveTo(dx, y - 11 * s); g.quadraticCurveTo(dx + 8 * s, y, dx + 5.5 * s, y + 4 * s); g.quadraticCurveTo(dx, y + 9 * s, dx - 5.5 * s, y + 4 * s); g.quadraticCurveTo(dx - 8 * s, y, dx, y - 11 * s); g.closePath();
      g.fillStyle = '#c4ecf2'; g.strokeStyle = ink; g.lineWidth = 2.5; g.stroke(); g.fill();
    };
    if (k < FALL) drop(dy + (end - dy) * (k / FALL) ** 2, 1);
    else {
      drop(dy, 0.3 + 0.7 * ((k - FALL) / (EVERY - FALL)));
      const r = (k - FALL) / 0.6;
      if (wet && r < 1) { g.globalAlpha = 1 - r; g.strokeStyle = '#ffffff'; g.lineWidth = 2.5; g.beginPath(); g.ellipse(dx, p.y, 6 + r * 26, 2 + r * 4, 0, 0, Math.PI * 2); g.stroke(); }
    }
    g.restore();
  }
}
