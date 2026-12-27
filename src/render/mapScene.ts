/** Everything around the ground of a hand-made map: the parallax layers behind it, and the water or clouds at the bottom. */
import type { TerrainTheme } from '../data/types';
import type { GameMap } from '../maps';
import type { Camera } from './camera';
import { layerImage } from './mapGround';
import { gradeColor, gradeTheme, lineColor, styleOf } from './layerStyle';

/** parallax layers cover the map plus 300 px above and 100 px below it (see tools/maps/kit.py) */
const TOP = -300, TALL = 1600;
const LAYERS = [['sky', 0.06], ['far', 0.22], ['near', 0.5]] as const;

export class MapScene {
  private layers: { canvas: HTMLCanvasElement; depth: number }[] = [];

  /** the foam on the water, and the sea of clouds */
  private foam: string;
  private clouds: string[];
  private line: string;

  constructor(private map: GameMap, private theme: TerrainTheme) {
    this.foam = gradeColor('#ffffff', 'terrain', theme, map.id);
    this.clouds = ['#c9dcf8', '#e6f0ff', '#ffffff'].map((c) => gradeColor(c, 'near', theme, map.id));
    this.line = `rgb(${lineColor('terrain', theme).map(Math.round).join(',')})`;
    this.theme = gradeTheme(theme, map.id);
    const k = matchMedia('(pointer: coarse)').matches ? 1 : 1.25;
    void Promise.all(LAYERS.map(([name]) => layerImage(map.id, name))).then((list) => {
      this.layers = list.flatMap((im, i) => {
        if (!im) return [];
        const c = document.createElement('canvas');
        c.width = map.width * k; c.height = TALL * k;
        c.getContext('2d')!.drawImage(im, 0, 0, c.width, c.height);
        return [{ canvas: c, depth: LAYERS[i][1] }];
      });
    });
  }

  drawBehind(g: CanvasRenderingContext2D, cam: Camera): void {
    const { viewW: vw, viewH: vh } = cam, W = this.map.width, H = this.map.height;
    const sky = g.createLinearGradient(0, 0, 0, vh);
    sky.addColorStop(0, this.theme.sky[0]); sky.addColorStop(1, this.theme.sky[1]);
    g.fillStyle = sky; g.fillRect(0, 0, vw, vh);
    const fit = vw / W; // zoom at which the whole map is in view
    for (const l of this.layers) {
      // far layers move and zoom less than the ground
      const z = fit + (cam.zoom - fit) * l.depth;
      const cx = W / 2 + (cam.x - W / 2) * l.depth, cy = H / 2 + (cam.y - H / 2) * l.depth;
      const x = vw / 2 - cx * z, y = vh / 2 + (TOP - cy) * z;
      g.drawImage(l.canvas, x, y, W * z, TALL * z);
    }
  }

  /** Drawn in world space, in front of the characters. */
  drawLiquid(g: CanvasRenderingContext2D, level: number, time: number): void {
    const x0 = -1200, x1 = this.map.width + 1200, bottom = this.map.height + 900;
    if (this.map.waterLevel === null) { this.drawCloudSea(g, time, x0, x1, bottom); return; }
    const wave = (off: number, amp: number, len: number, speed: number) => {
      g.beginPath(); g.moveTo(x0, bottom);
      for (let x = x0; x <= x1; x += 10) g.lineTo(x, level + off + Math.abs(Math.sin(x / len + time * speed)) * amp);
      g.lineTo(x1, bottom); g.closePath();
    };
    g.save();
    g.lineJoin = 'round';
    g.globalAlpha = 0.93;
    wave(-5, 9, 46, 0.5); g.fillStyle = this.theme.water; g.fill();
    g.globalAlpha = 1;
    g.strokeStyle = this.line; g.lineWidth = styleOf('terrain', this.map.id).outline; g.stroke();
    g.globalAlpha = 0.6;
    wave(0, 9, 46, 0.5); g.save(); g.clip(); g.fillStyle = this.foam; g.fillRect(x0, level - 6, x1 - x0, 7); g.restore();
    g.globalAlpha = 0.3; g.fillStyle = '#1f2a63';
    wave(34, 12, 70, -0.35); g.fill();
    wave(74, 14, 92, 0.25); g.fill();
    g.restore();
  }

  private drawCloudSea(g: CanvasRenderingContext2D, time: number, x0: number, x1: number, bottom: number): void {
    const H = this.map.height;
    for (const [y, r, gap, speed, fill, a] of [[H - 52, 66, 96, 7, this.clouds[0], 0.75], [H - 4, 78, 116, -10, this.clouds[1], 0.9], [H + 58, 92, 130, 14, this.clouds[2], 1]] as const) {
      g.globalAlpha = a; g.fillStyle = fill;
      g.beginPath();
      g.rect(x0, y + r * 0.35, x1 - x0, bottom);
      const shift = ((time * speed) % (gap * 3) + gap * 3) % (gap * 3);
      for (let i = -1, x = x0 - gap * 3 + shift; x < x1 + gap; x += gap, i++) { const k = r * (0.72 + 0.28 * Math.sin((i % 3) * 2.1)); g.moveTo(x + k, y + r * 0.35); g.arc(x, y + r * 0.35, k, 0, Math.PI * 2); }
      g.fill();
    }
    g.globalAlpha = 1;
  }
}
