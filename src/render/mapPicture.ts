/** A whole hand-made map in one picture (plans with the spawn points marked). Used by scripts/map-shots.mjs. */
import { mapTerrain, type GameMap } from '../maps';
import { THEMES } from '../terrain/themes';
import { createBot } from '../game/factory';
import { RACES } from '../data/races';
import { drawCharacter } from './critters';
import { lookReady } from './svgCritters';
import { Camera } from './camera';
import { drawHazard } from './hazards';
import { MapGround, preloadMap } from './mapGround';
import { MapScene } from './mapScene';
import { drawPuddles } from './puddles';
import { drawLampLight, drawRibbon } from './library';

export async function drawWholeMap(m: GameMap, width: number, marks = false, people: number[] = []): Promise<HTMLCanvasElement> {
  const c = document.createElement('canvas');
  c.width = width; c.height = (width * m.height) / m.width;
  const g = c.getContext('2d')!, k = width / m.width, theme = THEMES[m.theme];
  await preloadMap(m.id);
  const ground = new MapGround(mapTerrain(m), theme, m), scene = new MapScene(m, theme);
  while (!ground.ready) await new Promise((r) => setTimeout(r, 20));
  const cam = new Camera(m.width, m.height);
  cam.resize(m.width, m.height); cam.zoom = 1; cam.x = m.width / 2; cam.y = m.height / 2;
  g.scale(k, k);
  scene.drawBehind(g, cam);
  ground.draw(g);
  drawLampLight(g, m, -1);
  drawRibbon(g, m, 0.4);
  m.hazards.barrels.forEach((p, i) => drawHazard(g, { id: i, kind: 'barrel', vy: 0, fuse: 0, ...p }, 0));
  m.hazards.mines.forEach((p, i) => drawHazard(g, { id: i, kind: 'mine', vy: 0, fuse: 0, ...p }, 0));
  // characters at the size they have in a battle, standing on some of the starting points
  for (const [i, n] of people.entries()) {
    const s = m.spawns[n], c = createBot('easy', i, 1);
    c.look = { ...RACES[i % RACES.length].look, size: 15 }; c.x = s.x; c.y = s.y; c.facing = s.side === 'left' ? 1 : -1;
    while (!lookReady(c.look)) await new Promise((r) => setTimeout(r, 20));
    drawCharacter(g, c, 0, true);
  }
  drawPuddles(g, m, mapTerrain(m), theme.water, 0.3);
  ground.drawFront(g);
  scene.drawLiquid(g, m.waterLevel ?? 0, 0);
  // one colour: any player or enemy can start on any point
  if (marks) [...m.spawns].sort((a, b) => a.x - b.x).forEach((s, i) => {
    const n = i + 1, up = people.some((p) => m.spawns[p] === s) ? 44 : 0, y = s.y - 74 - up;
    g.strokeStyle = '#2a1a2e'; g.lineWidth = 5; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(s.x, s.y - 4 - up); g.lineTo(s.x - 13, y + 18); g.arc(s.x, y, 23, 2.2, Math.PI + 4.08); g.closePath();
    g.fillStyle = '#f59a23'; g.stroke(); g.fill();
    g.fillStyle = '#ffffff'; g.font = "700 30px 'Lilita One', system-ui, sans-serif"; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.strokeText(String(n), s.x, y + 2); g.fillText(String(n), s.x, y + 2);
  });
  return c;
}
