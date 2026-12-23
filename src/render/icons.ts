/**
 * Procedural item icons (weapons, masks, artifacts, materials, currencies), rendered once
 * to data URLs for the DOM UI and also drawn in-world (held artifacts). Every part uses
 * the same top-left key light: metal gets specular bands, wood gets grain, gems get facets.
 */
import type { IconKind, Item } from '../data/types';
import { drawMask, roundRect, shade } from './critters';
import { artReady, drawSvgArtifact, drawSvgGearIcon } from './svgCritters';
import { getItem } from '../data/items';

const ink = 'rgba(16,11,8,0.9)';

type G = CanvasRenderingContext2D;

const lin = (g: G, x0: number, y0: number, x1: number, y1: number, stops: [number, string][]) => { const gr = g.createLinearGradient(x0, y0, x1, y1); for (const [o, c] of stops) gr.addColorStop(o, c); return gr; };
/** Brushed metal across the short axis of a part. */
const metal = (g: G, y0: number, y1: number, base: string) => lin(g, 0, y0, 0, y1, [[0, shade(base, 70)], [0.18, shade(base, 35)], [0.5, base], [0.8, shade(base, -45)], [1, shade(base, -75)]]);
const woodFill = (g: G, y0: number, y1: number, base = '#7a4e2a') => lin(g, 0, y0, 0, y1, [[0, shade(base, 45)], [0.5, base], [1, shade(base, -50)]]);

function grain(g: G, x: number, y: number, w: number, h: number) {
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
  g.strokeStyle = 'rgba(30,14,4,0.35)'; g.lineWidth = Math.max(0.6, h * 0.06);
  for (let i = 0; i < 5; i++) { const yy = y + h * (0.15 + i * 0.18); g.beginPath(); g.moveTo(x, yy); g.bezierCurveTo(x + w * 0.3, yy - h * 0.08, x + w * 0.6, yy + h * 0.1, x + w, yy); g.stroke(); }
  g.restore();
}

function spec(g: G, x: number, y: number, w: number, h: number) {
  g.fillStyle = 'rgba(255,255,255,0.55)'; roundRect(g, x, y, w, h, h / 2); g.fill();
}

function screw(g: G, x: number, y: number, r: number) {
  g.fillStyle = lin(g, x - r, y - r, x + r, y + r, [[0, '#f0f0f0'], [1, '#4a4a4a']]); g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  g.strokeStyle = 'rgba(0,0,0,0.6)'; g.lineWidth = r * 0.4; g.beginPath(); g.moveTo(x - r * 0.6, y); g.lineTo(x + r * 0.6, y); g.stroke();
}

function shadowUnder(g: G, S: number) {
  g.fillStyle = 'rgba(0,0,0,0.28)'; g.beginPath(); g.ellipse(S / 2, S * 0.86, S * 0.32, S * 0.05, 0, 0, Math.PI * 2); g.fill();
}

/** Faceted gem with a lit table and a sparkle. */
function gemShape(g: G, cx: number, cy: number, r: number, base: string) {
  const top = cy - r * 0.55, mid = cy - r * 0.1, bot = cy + r * 0.85;
  const pts = { tl: [cx - r * 0.55, top], tr: [cx + r * 0.55, top], ml: [cx - r, mid], mr: [cx + r, mid], b: [cx, bot] } as const;
  const poly = (ps: readonly (readonly number[])[], fill: string | CanvasGradient) => { g.fillStyle = fill; g.beginPath(); ps.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); };
  poly([pts.tl, pts.tr, pts.mr, pts.b, pts.ml], base);
  poly([pts.tl, pts.tr, [cx + r * 0.35, mid], [cx - r * 0.35, mid]], shade(base, 60));
  poly([pts.tl, [cx - r * 0.35, mid], pts.ml], shade(base, 25));
  poly([pts.tr, pts.mr, [cx + r * 0.35, mid]], shade(base, -10));
  poly([pts.ml, [cx - r * 0.35, mid], pts.b], shade(base, 10));
  poly([[cx - r * 0.35, mid], [cx + r * 0.35, mid], pts.b], shade(base, -25));
  poly([[cx + r * 0.35, mid], pts.mr, pts.b], shade(base, -60));
  g.strokeStyle = 'rgba(0,0,0,0.6)'; g.lineWidth = Math.max(1, r * 0.06); g.beginPath(); [pts.tl, pts.tr, pts.mr, pts.b, pts.ml].forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.stroke();
  g.fillStyle = 'rgba(255,255,255,0.9)'; g.beginPath(); g.moveTo(cx - r * 0.25, top + r * 0.12); g.lineTo(cx - r * 0.18, top + r * 0.28); g.lineTo(cx - r * 0.33, top + r * 0.2); g.fill();
}

/** The mask that each mask icon is drawn from. */
const MASK_ART: Partial<Record<IconKind, string>> = { mask_gas: 'gas_mask', mask_medic: 'medic_cap', mask_visor: 'tactician_visor', mask_horn: 'horned_helm', mask_crown: 'storm_crown',
  mask_goggles: 'mask_fizzwick', mask_feathers: 'mask_moss', mask_mech: 'mask_grind', mask_hood: 'mask_nyx', mask_plague: 'plague_visage', mask_warlord: 'warlord_helm', mask_panama: 'panama', mask_samurai: 'mask_skarn' };

/** Artifacts drawn from their own SVG (src/assets/artifacts), unless recoloured. */
const ARTIFACT_ART: Partial<Record<IconKind, string>> = { fang: 'vampire_fang', feather: 'wind_feather', skull: 'thorn_idol', eye: 'shadow_eye', idol_blood: 'blood_idol' };

export function drawIcon(g: G, kind: IconKind, color: string, S: number): void {
  const artifact = ARTIFACT_ART[kind];
  if (artifact && color === getItem(artifact)?.color && drawSvgArtifact(g, artifact, S)) return;
  g.save();
  g.lineJoin = 'round'; g.lineCap = 'round';
  g.strokeStyle = ink;
  const lw = Math.max(1, S * 0.028);
  g.lineWidth = lw;
  const c = S / 2;
  const out = () => { g.strokeStyle = ink; g.lineWidth = lw; g.stroke(); };
  switch (kind) {
    case 'coin': {
      shadowUnder(g, S);
      const r = S * 0.38;
      g.fillStyle = lin(g, c - r, c - r, c + r, c + r, [[0, '#8a5a10'], [1, '#4a2e06']]); g.beginPath(); g.ellipse(c + S * 0.02, c + S * 0.03, r, r, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = lin(g, c - r, c - r, c + r, c + r, [[0, '#fff2b0'], [0.35, '#f0c040'], [0.7, '#c08a18'], [1, '#7a5208']]); g.beginPath(); g.arc(c, c, r, 0, Math.PI * 2); g.fill(); out();
      g.strokeStyle = 'rgba(90,56,6,0.8)'; g.lineWidth = S * 0.03; g.beginPath(); g.arc(c, c, r * 0.78, 0, Math.PI * 2); g.stroke();
      g.fillStyle = lin(g, c - r, c - r, c + r, c + r, [[0, '#ffe890'], [1, '#a87010']]); g.beginPath(); g.arc(c, c, r * 0.72, 0, Math.PI * 2); g.fill();
      // embossed crown/claw mark
      g.font = `900 ${Math.round(S * 0.42)}px Georgia, serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillStyle = 'rgba(120,76,8,0.85)'; g.fillText('B', c + S * 0.015, c + S * 0.035);
      g.fillStyle = '#fff4c0'; g.fillText('B', c - S * 0.01, c + S * 0.01);
      g.fillStyle = 'rgba(255,255,255,0.7)'; g.beginPath(); g.ellipse(c - r * 0.45, c - r * 0.5, r * 0.22, r * 0.1, -0.7, 0, Math.PI * 2); g.fill();
      break;
    }
    case 'heart': {
      shadowUnder(g, S);
      const r = S * 0.36;
      const heart = (dx: number, dy: number, k: number) => {
        g.beginPath();
        g.moveTo(c + dx, c + dy + r * 0.95 * k);
        g.bezierCurveTo(c + dx - r * 1.25 * k, c + dy + r * 0.1 * k, c + dx - r * 0.95 * k, c + dy - r * 0.95 * k, c + dx, c + dy - r * 0.45 * k);
        g.bezierCurveTo(c + dx + r * 0.95 * k, c + dy - r * 0.95 * k, c + dx + r * 1.25 * k, c + dy + r * 0.1 * k, c + dx, c + dy + r * 0.95 * k);
        g.closePath();
      };
      g.fillStyle = '#3a0806'; heart(S * 0.02, S * 0.03, 1); g.fill();
      g.fillStyle = lin(g, c - r, c - r, c + r, c + r, [[0, '#ff8a7a'], [0.35, '#e0281e'], [0.75, '#9a120c'], [1, '#5a0806']]); heart(0, 0, 1); g.fill(); out();
      g.strokeStyle = 'rgba(255,200,180,0.35)'; g.lineWidth = S * 0.02; heart(0, S * 0.01, 0.78); g.stroke();
      g.fillStyle = 'rgba(255,255,255,0.75)'; g.beginPath(); g.ellipse(c - r * 0.48, c - r * 0.38, r * 0.2, r * 0.1, -0.7, 0, Math.PI * 2); g.fill();
      break;
    }
    case 'statpoint': {
      // a bronze rank shield with three gold chevrons
      shadowUnder(g, S);
      const w = S * 0.34, top = c - S * 0.36, bot = c + S * 0.4;
      const shield = (dx: number, dy: number) => { g.beginPath(); g.moveTo(c - w + dx, top + dy); g.lineTo(c + w + dx, top + dy); g.lineTo(c + w + dx, c + dy); g.quadraticCurveTo(c + w * 0.9 + dx, bot - S * 0.12 + dy, c + dx, bot + dy); g.quadraticCurveTo(c - w * 0.9 + dx, bot - S * 0.12 + dy, c - w + dx, c + dy); g.closePath(); };
      g.fillStyle = '#2a1606'; shield(S * 0.02, S * 0.03); g.fill();
      g.fillStyle = lin(g, c - w, top, c + w, bot, [[0, '#4a6a9a'], [0.5, '#24406a'], [1, '#12223a']]); shield(0, 0); g.fill(); out();
      g.strokeStyle = lin(g, c - w, top, c + w, bot, [[0, '#ffe08a'], [0.5, '#c8901e'], [1, '#7a5208']]); g.lineWidth = S * 0.045; shield(0, 0); g.stroke();
      for (let i = 0; i < 3; i++) {
        const y = c + S * 0.14 - i * S * 0.15;
        g.lineJoin = 'round'; g.lineCap = 'round';
        g.strokeStyle = '#3a2404'; g.lineWidth = S * 0.085; g.beginPath(); g.moveTo(c - S * 0.19, y + S * 0.09); g.lineTo(c, y - S * 0.01); g.lineTo(c + S * 0.19, y + S * 0.09); g.stroke();
        g.strokeStyle = lin(g, c, y - S * 0.05, c, y + S * 0.1, [[0, '#fff2b0'], [0.5, '#f0c040'], [1, '#a87010']]); g.lineWidth = S * 0.055; g.beginPath(); g.moveTo(c - S * 0.19, y + S * 0.09); g.lineTo(c, y - S * 0.01); g.lineTo(c + S * 0.19, y + S * 0.09); g.stroke();
      }
      g.fillStyle = 'rgba(255,255,255,0.35)'; g.beginPath(); g.ellipse(c - w * 0.5, top + S * 0.1, w * 0.3, S * 0.05, -0.3, 0, Math.PI * 2); g.fill();
      break;
    }
    case 'gemstone': {
      shadowUnder(g, S);
      gemShape(g, c, c, S * 0.38, color);
      break;
    }
    case 'wrench': {
      shadowUnder(g, S);
      g.translate(c, c); g.rotate(-0.8);
      g.fillStyle = woodFill(g, -S * 0.06, S * 0.06, '#6a3e22'); roundRect(g, S * 0.02, -S * 0.06, S * 0.38, S * 0.12, S * 0.05); g.fill(); out(); grain(g, S * 0.02, -S * 0.06, S * 0.38, S * 0.12);
      g.strokeStyle = '#2a1a10'; g.lineWidth = S * 0.025; for (const x of [0.12, 0.2, 0.28]) { g.beginPath(); g.moveTo(S * x, -S * 0.06); g.lineTo(S * x, S * 0.06); g.stroke(); }
      g.fillStyle = metal(g, -S * 0.05, S * 0.05, '#8a929a'); roundRect(g, -S * 0.16, -S * 0.045, S * 0.22, S * 0.09, S * 0.03); g.fill(); out();
      g.fillStyle = metal(g, -S * 0.18, S * 0.18, '#9aa2aa');
      g.beginPath(); g.arc(-S * 0.22, 0, S * 0.17, 0.75, Math.PI * 2 - 0.75); g.lineTo(-S * 0.1, -S * 0.04); g.lineTo(-S * 0.14, 0); g.lineTo(-S * 0.1, S * 0.04); g.closePath(); g.fill(); out();
      spec(g, -S * 0.32, -S * 0.12, S * 0.12, S * 0.03);
      break;
    }
    case 'shotgun': case 'sawedoff': case 'rifle': case 'sniper': {
      shadowUnder(g, S);
      const long = kind === 'sniper' || kind === 'rifle';
      const short = kind === 'sawedoff';
      g.translate(c, c); g.rotate(-0.38);
      const bl = S * (long ? 0.9 : short ? 0.55 : 0.75);
      // stock
      g.fillStyle = woodFill(g, -S * 0.04, S * 0.16, shade(color, -10));
      g.beginPath(); g.moveTo(-S * 0.46, -S * 0.02); g.lineTo(-S * 0.12, -S * 0.04); g.lineTo(-S * 0.08, S * 0.06); g.lineTo(-S * 0.2, S * 0.08); g.lineTo(-S * 0.44, S * 0.16); g.closePath(); g.fill(); out();
      grain(g, -S * 0.46, -S * 0.04, S * 0.38, S * 0.2);
      // receiver
      g.fillStyle = metal(g, -S * 0.06, S * 0.06, '#3a4048'); roundRect(g, -S * 0.14, -S * 0.06, S * 0.24, S * 0.12, S * 0.02); g.fill(); out();
      screw(g, -S * 0.05, 0, S * 0.015);
      // barrel(s)
      g.fillStyle = metal(g, -S * 0.055, S * 0.01, '#5a626c'); roundRect(g, S * 0.08, -S * 0.055, bl - S * 0.3, S * (kind === 'shotgun' || short ? 0.06 : 0.045), S * 0.015); g.fill(); out();
      if (kind === 'shotgun' || short) { g.fillStyle = metal(g, 0, S * 0.05, '#4a525c'); roundRect(g, S * 0.08, S * 0.005, bl - S * 0.32, S * 0.05, S * 0.015); g.fill(); out(); }
      spec(g, S * 0.1, -S * 0.05, bl - S * 0.38, S * 0.012);
      // pump / handguard
      if (kind === 'shotgun') { g.fillStyle = woodFill(g, -S * 0.01, S * 0.08, '#6a3e22'); roundRect(g, S * 0.16, -S * 0.01, S * 0.16, S * 0.08, S * 0.02); g.fill(); out(); g.strokeStyle = 'rgba(0,0,0,0.4)'; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(S * (0.18 + i * 0.035), -S * 0.005); g.lineTo(S * (0.18 + i * 0.035), S * 0.065); g.stroke(); } }
      if (kind === 'sniper') { g.fillStyle = metal(g, -S * 0.17, -S * 0.08, '#20262c'); roundRect(g, -S * 0.08, -S * 0.16, S * 0.28, S * 0.07, S * 0.03); g.fill(); out(); g.fillStyle = lin(g, 0, 0, S * 0.03, 0, [[0, '#a0e8ff'], [1, '#2a6a9a']]); g.beginPath(); g.ellipse(S * 0.2, -S * 0.125, S * 0.012, S * 0.03, 0, 0, Math.PI * 2); g.fill(); g.fillStyle = '#2a2a2a'; g.fillRect(S * 0.02, -S * 0.09, S * 0.03, S * 0.04); }
      if (kind === 'rifle') { g.strokeStyle = '#2a1a10'; g.lineWidth = S * 0.012; g.beginPath(); g.moveTo(-S * 0.35, S * 0.06); g.quadraticCurveTo(0, S * 0.2, S * 0.3, -S * 0.02); g.stroke(); }
      // trigger guard
      g.strokeStyle = '#2a2e34'; g.lineWidth = S * 0.018; g.beginPath(); g.arc(-S * 0.06, S * 0.08, S * 0.035, 0, Math.PI); g.stroke();
      g.fillStyle = color; g.globalAlpha = 0.6; g.fillRect(-S * 0.12, -S * 0.065, S * 0.04, S * 0.012); g.globalAlpha = 1;
      break;
    }
    case 'hammer': {
      shadowUnder(g, S);
      g.translate(c, c); g.rotate(-0.7);
      // ash handle with leather grip
      g.fillStyle = woodFill(g, -S * 0.035, S * 0.035, '#8a5a32'); roundRect(g, -S * 0.04, -S * 0.12, S * 0.08, S * 0.5, S * 0.03); g.fill(); out(); grain(g, -S * 0.04, -S * 0.12, S * 0.08, S * 0.5);
      g.fillStyle = lin(g, -S * 0.05, 0, S * 0.05, 0, [[0, '#4a2a14'], [0.5, '#7a4a24'], [1, '#3a200e']]); roundRect(g, -S * 0.05, S * 0.2, S * 0.1, S * 0.17, S * 0.02); g.fill(); out();
      g.strokeStyle = 'rgba(20,10,4,0.6)'; g.lineWidth = S * 0.01; for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(-S * 0.05, S * (0.22 + i * 0.032)); g.lineTo(S * 0.05, S * (0.24 + i * 0.032)); g.stroke(); }
      // forged steel head
      g.fillStyle = metal(g, -S * 0.3, -S * 0.1, color); roundRect(g, -S * 0.26, -S * 0.32, S * 0.52, S * 0.22, S * 0.03); g.fill(); out();
      g.fillStyle = metal(g, -S * 0.34, -S * 0.08, shade(color, -20)); roundRect(g, -S * 0.3, -S * 0.34, S * 0.08, S * 0.26, S * 0.02); g.fill(); out(); roundRect(g, S * 0.22, -S * 0.34, S * 0.08, S * 0.26, S * 0.02); g.fill(); out();
      spec(g, -S * 0.2, -S * 0.3, S * 0.4, S * 0.035);
      g.fillStyle = metal(g, -S * 0.12, -S * 0.08, '#5a6068'); roundRect(g, -S * 0.06, -S * 0.12, S * 0.12, S * 0.06, S * 0.01); g.fill(); out();
      screw(g, -S * 0.14, -S * 0.21, S * 0.025); screw(g, S * 0.14, -S * 0.21, S * 0.025);
      break;
    }
    case 'dynamite': {
      shadowUnder(g, S);
      g.translate(c, c + S * 0.05); g.rotate(-0.2);
      for (const dx of [-0.13, 0, 0.13]) {
        g.fillStyle = lin(g, S * (dx - 0.06), 0, S * (dx + 0.06), 0, [[0, shade(color, 50)], [0.45, color], [1, shade(color, -60)]]);
        roundRect(g, S * (dx - 0.06), -S * 0.25, S * 0.12, S * 0.5, S * 0.03); g.fill(); out();
        g.fillStyle = '#e8d8b0'; g.beginPath(); g.ellipse(S * dx, -S * 0.25, S * 0.055, S * 0.02, 0, 0, Math.PI * 2); g.fill(); out();
      }
      g.fillStyle = lin(g, 0, -S * 0.08, 0, S * 0.02, [[0, '#5a4028'], [1, '#2a1a0c']]); g.fillRect(-S * 0.2, -S * 0.08, S * 0.4, S * 0.09); out();
      g.fillStyle = '#f0e0b0'; g.fillRect(-S * 0.09, S * 0.06, S * 0.18, S * 0.1); g.fillStyle = '#7a1a12'; g.font = `900 ${Math.round(S * 0.07)}px sans-serif`; g.textAlign = 'center'; g.fillText('TNT', 0, S * 0.135);
      g.strokeStyle = '#3a2a1a'; g.lineWidth = S * 0.02; g.beginPath(); g.moveTo(0, -S * 0.27); g.bezierCurveTo(S * 0.08, -S * 0.36, S * 0.16, -S * 0.3, S * 0.2, -S * 0.38); g.stroke();
      g.save(); g.shadowColor = '#ffb030'; g.shadowBlur = S * 0.08; g.fillStyle = '#ffe07a'; g.beginPath(); g.arc(S * 0.21, -S * 0.39, S * 0.035, 0, Math.PI * 2); g.fill(); g.restore();
      g.strokeStyle = '#ffd24a'; g.lineWidth = S * 0.01; for (let i = 0; i < 6; i++) { const a = i * 1.05; g.beginPath(); g.moveTo(S * 0.21 + Math.cos(a) * S * 0.04, -S * 0.39 + Math.sin(a) * S * 0.04); g.lineTo(S * 0.21 + Math.cos(a) * S * 0.08, -S * 0.39 + Math.sin(a) * S * 0.08); g.stroke(); }
      break;
    }
    case 'molotov': {
      shadowUnder(g, S);
      g.translate(c, c + S * 0.06); g.rotate(0.25);
      const bottle = new Path2D();
      bottle.moveTo(-S * 0.05, -S * 0.3); bottle.lineTo(-S * 0.05, -S * 0.16); bottle.quadraticCurveTo(-S * 0.17, -S * 0.12, -S * 0.17, -S * 0.02);
      bottle.lineTo(-S * 0.17, S * 0.28); bottle.quadraticCurveTo(-S * 0.17, S * 0.32, -S * 0.13, S * 0.32); bottle.lineTo(S * 0.13, S * 0.32); bottle.quadraticCurveTo(S * 0.17, S * 0.32, S * 0.17, S * 0.28);
      bottle.lineTo(S * 0.17, -S * 0.02); bottle.quadraticCurveTo(S * 0.17, -S * 0.12, S * 0.05, -S * 0.16); bottle.lineTo(S * 0.05, -S * 0.3); bottle.closePath();
      g.save(); g.clip(bottle);
      g.fillStyle = 'rgba(110,160,90,0.55)'; g.fillRect(-S * 0.2, -S * 0.32, S * 0.4, S * 0.66);
      g.fillStyle = lin(g, 0, 0, 0, S * 0.32, [[0, shade('#c8a030', 30)], [1, '#7a5a10']]); g.fillRect(-S * 0.2, S * 0.02, S * 0.4, S * 0.32);
      g.fillStyle = 'rgba(255,255,255,0.4)'; g.fillRect(-S * 0.13, -S * 0.08, S * 0.04, S * 0.34);
      g.restore();
      g.strokeStyle = ink; g.lineWidth = lw; g.stroke(bottle);
      // rag wick and flame
      g.fillStyle = lin(g, -S * 0.05, 0, S * 0.05, 0, [[0, '#e8dcc0'], [1, '#9a8a6a']]); g.beginPath(); g.moveTo(-S * 0.05, -S * 0.3); g.lineTo(-S * 0.08, -S * 0.42); g.lineTo(S * 0.04, -S * 0.4); g.lineTo(S * 0.05, -S * 0.3); g.closePath(); g.fill(); out();
      g.save(); g.shadowColor = color; g.shadowBlur = S * 0.12;
      g.fillStyle = lin(g, 0, -S * 0.62, 0, -S * 0.4, [[0, 'rgba(255,240,160,0.2)'], [0.4, '#ffd24a'], [1, color]]);
      g.beginPath(); g.moveTo(-S * 0.07, -S * 0.41); g.quadraticCurveTo(-S * 0.1, -S * 0.52, -S * 0.01, -S * 0.62); g.quadraticCurveTo(0, -S * 0.52, S * 0.06, -S * 0.5); g.quadraticCurveTo(S * 0.06, -S * 0.44, S * 0.03, -S * 0.4); g.closePath(); g.fill(); g.restore();
      break;
    }
    case 'drill': {
      shadowUnder(g, S);
      g.translate(c, c); g.rotate(-0.5);
      // motor housing
      g.fillStyle = metal(g, -S * 0.14, S * 0.14, color); roundRect(g, -S * 0.36, -S * 0.14, S * 0.34, S * 0.28, S * 0.05); g.fill(); out();
      g.fillStyle = 'rgba(0,0,0,0.4)'; for (let i = 0; i < 4; i++) g.fillRect(-S * 0.32 + i * S * 0.06, -S * 0.09, S * 0.025, S * 0.18);
      spec(g, -S * 0.34, -S * 0.12, S * 0.3, S * 0.03);
      g.fillStyle = woodFill(g, S * 0.1, S * 0.32, '#5a3a24'); roundRect(g, -S * 0.26, S * 0.1, S * 0.1, S * 0.22, S * 0.03); g.fill(); out();
      g.fillStyle = metal(g, -S * 0.1, S * 0.1, '#5a6068'); roundRect(g, -S * 0.04, -S * 0.1, S * 0.08, S * 0.2, S * 0.02); g.fill(); out();
      // spiral bit
      g.fillStyle = metal(g, -S * 0.1, S * 0.1, '#c0c6ce'); g.beginPath(); g.moveTo(S * 0.04, -S * 0.1); g.lineTo(S * 0.42, 0); g.lineTo(S * 0.04, S * 0.1); g.closePath(); g.fill(); out();
      g.strokeStyle = 'rgba(30,34,40,0.7)'; g.lineWidth = S * 0.018;
      for (let i = 0; i < 5; i++) { const x = S * (0.07 + i * 0.065), h = S * 0.1 * (1 - (x - S * 0.04) / (S * 0.38)); g.beginPath(); g.moveTo(x, -h); g.lineTo(x + S * 0.05, h); g.stroke(); }
      break;
    }
    case 'grenade': {
      shadowUnder(g, S);
      const r = S * 0.26;
      g.fillStyle = lin(g, c - r, c - r, c + r, c + r, [[0, shade(color, 55)], [0.5, color], [1, shade(color, -70)]]);
      g.beginPath(); g.ellipse(c, c + S * 0.08, r, r * 1.08, 0, 0, Math.PI * 2); g.fill(); out();
      g.save(); g.beginPath(); g.ellipse(c, c + S * 0.08, r, r * 1.08, 0, 0, Math.PI * 2); g.clip();
      g.strokeStyle = shade(color, -55); g.lineWidth = S * 0.02;
      for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(c + i * r * 0.4, c - r); g.quadraticCurveTo(c + i * r * 0.55, c + S * 0.08, c + i * r * 0.4, c + r * 1.3); g.stroke(); }
      for (let j = -1; j <= 1; j++) { g.beginPath(); g.moveTo(c - r, c + S * 0.08 + j * r * 0.45); g.lineTo(c + r, c + S * 0.08 + j * r * 0.45); g.stroke(); }
      g.restore();
      g.fillStyle = metal(g, c - S * 0.3, c - S * 0.18, '#8a8f96'); roundRect(g, c - S * 0.09, c - S * 0.3, S * 0.18, S * 0.13, S * 0.02); g.fill(); out();
      g.fillStyle = metal(g, c - S * 0.29, c - S * 0.1, '#6a7078'); g.beginPath(); g.moveTo(c + S * 0.06, c - S * 0.28); g.lineTo(c + S * 0.22, c - S * 0.18); g.lineTo(c + S * 0.2, c - S * 0.06); g.lineTo(c + S * 0.08, c - S * 0.18); g.closePath(); g.fill(); out();
      g.strokeStyle = '#c8ccd2'; g.lineWidth = S * 0.022; g.beginPath(); g.arc(c - S * 0.12, c - S * 0.3, S * 0.06, 0, Math.PI * 2); g.stroke();
      g.fillStyle = 'rgba(255,255,255,0.5)'; g.beginPath(); g.ellipse(c - r * 0.4, c - r * 0.1, r * 0.2, r * 0.32, -0.5, 0, Math.PI * 2); g.fill();
      break;
    }
    case 'mortar': {
      shadowUnder(g, S);
      g.translate(c, c); g.rotate(0.55);
      g.fillStyle = metal(g, -S * 0.17, S * 0.17, '#555a60');
      g.beginPath(); g.moveTo(-S * 0.08, S * 0.22); g.lineTo(-S * 0.2, S * 0.4); g.lineTo(0, S * 0.32); g.lineTo(S * 0.2, S * 0.4); g.lineTo(S * 0.08, S * 0.22); g.closePath(); g.fill(); out();
      g.fillStyle = lin(g, -S * 0.17, 0, S * 0.17, 0, [[0, shade(color, 55)], [0.45, color], [1, shade(color, -70)]]);
      g.beginPath(); g.moveTo(-S * 0.15, S * 0.24); g.lineTo(-S * 0.17, -S * 0.05); g.quadraticCurveTo(-S * 0.15, -S * 0.36, 0, -S * 0.4); g.quadraticCurveTo(S * 0.15, -S * 0.36, S * 0.17, -S * 0.05); g.lineTo(S * 0.15, S * 0.24); g.closePath(); g.fill(); out();
      g.fillStyle = '#d8b040'; g.fillRect(-S * 0.165, S * 0.02, S * 0.33, S * 0.05);
      g.fillStyle = 'rgba(255,255,255,0.45)'; roundRect(g, -S * 0.11, -S * 0.3, S * 0.05, S * 0.45, S * 0.02); g.fill();
      break;
    }
    case 'orb': {
      shadowUnder(g, S);
      const r = S * 0.3;
      g.save(); g.shadowColor = color; g.shadowBlur = S * 0.2;
      const gr = g.createRadialGradient(c - r * 0.35, c - r * 0.35, r * 0.05, c, c, r);
      gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.35, shade(color, 40)); gr.addColorStop(1, shade(color, -60));
      g.beginPath(); g.arc(c, c, r, 0, Math.PI * 2); g.fillStyle = gr; g.fill(); g.restore(); out();
      g.strokeStyle = metal(g, c - r, c + r, '#8a7040'); g.lineWidth = S * 0.04;
      g.beginPath(); g.ellipse(c, c, r * 1.05, r * 0.3, -0.4, 0, Math.PI * 2); g.stroke();
      g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = S * 0.02;
      g.beginPath(); g.moveTo(c - r * 0.3, c - r * 0.4); g.lineTo(c + r * 0.05, c - r * 0.05); g.lineTo(c - r * 0.1, c + r * 0.05); g.lineTo(c + r * 0.3, c + r * 0.45); g.stroke();
      break;
    }
    case 'jetpack': {
      shadowUnder(g, S);
      g.fillStyle = metal(g, c - S * 0.1, c + S * 0.05, '#5a4a3a'); roundRect(g, c - S * 0.14, c - S * 0.12, S * 0.28, S * 0.12, S * 0.03); g.fill(); out();
      for (const dx of [-0.16, 0.06]) {
        g.fillStyle = lin(g, c + S * dx, 0, c + S * (dx + 0.18), 0, [[0, shade(color, 60)], [0.4, color], [1, shade(color, -70)]]);
        roundRect(g, c + S * dx - S * 0.03, c - S * 0.3, S * 0.16, S * 0.46, S * 0.08); g.fill(); out();
        g.fillStyle = metal(g, c + S * 0.14, c + S * 0.22, '#3a3a3a'); g.beginPath(); g.moveTo(c + S * dx, c + S * 0.15); g.lineTo(c + S * (dx + 0.1), c + S * 0.15); g.lineTo(c + S * (dx + 0.12), c + S * 0.22); g.lineTo(c + S * (dx - 0.02), c + S * 0.22); g.closePath(); g.fill(); out();
        const fl = g.createLinearGradient(0, c + S * 0.22, 0, c + S * 0.44); fl.addColorStop(0, '#fff0a0'); fl.addColorStop(0.5, '#ff8a2a'); fl.addColorStop(1, 'rgba(255,60,20,0)');
        g.fillStyle = fl; g.beginPath(); g.moveTo(c + S * (dx - 0.01), c + S * 0.22); g.quadraticCurveTo(c + S * (dx + 0.05), c + S * 0.5, c + S * (dx + 0.11), c + S * 0.22); g.fill();
        spec(g, c + S * dx, c - S * 0.26, S * 0.03, S * 0.3);
      }
      break;
    }
    case 'medkit': {
      shadowUnder(g, S);
      g.fillStyle = metal(g, c - S * 0.36, c - S * 0.24, '#6a6e74'); roundRect(g, c - S * 0.1, c - S * 0.34, S * 0.2, S * 0.1, S * 0.03); g.fill(); out();
      g.fillStyle = lin(g, 0, c - S * 0.24, 0, c + S * 0.28, [[0, '#ffffff'], [0.6, '#e4e2dc'], [1, '#a8a6a0']]); roundRect(g, c - S * 0.34, c - S * 0.24, S * 0.68, S * 0.5, S * 0.07); g.fill(); out();
      g.fillStyle = lin(g, 0, c - S * 0.15, 0, c + S * 0.2, [[0, shade(color, 40)], [1, shade(color, -50)]]);
      g.fillRect(c - S * 0.06, c - S * 0.16, S * 0.12, S * 0.34); g.fillRect(c - S * 0.17, c - S * 0.05, S * 0.34, S * 0.12);
      g.strokeStyle = 'rgba(0,0,0,0.2)'; g.beginPath(); g.moveTo(c - S * 0.34, c - S * 0.14); g.lineTo(c + S * 0.34, c - S * 0.14); g.stroke();
      screw(g, c - S * 0.27, c + S * 0.18, S * 0.02); screw(g, c + S * 0.27, c + S * 0.18, S * 0.02);
      break;
    }
    case 'shield': {
      shadowUnder(g, S);
      const path = () => { g.beginPath(); g.moveTo(c, c - S * 0.36); g.quadraticCurveTo(c + S * 0.34, c - S * 0.3, c + S * 0.32, c - S * 0.05); g.quadraticCurveTo(c + S * 0.27, c + S * 0.26, c, c + S * 0.38); g.quadraticCurveTo(c - S * 0.27, c + S * 0.26, c - S * 0.32, c - S * 0.05); g.quadraticCurveTo(c - S * 0.34, c - S * 0.3, c, c - S * 0.36); };
      path(); g.fillStyle = metal(g, c - S * 0.36, c + S * 0.38, '#9aa2aa'); g.fill(); out();
      g.save(); g.translate(c, c); g.scale(0.8, 0.8); g.translate(-c, -c + S * 0.02); path(); g.restore();
      g.fillStyle = lin(g, c - S * 0.3, c - S * 0.3, c + S * 0.3, c + S * 0.3, [[0, shade(color, 50)], [0.5, color], [1, shade(color, -60)]]); g.fill();
      g.fillStyle = metal(g, c - S * 0.1, c + S * 0.1, '#e0c070'); g.beginPath(); g.arc(c, c, S * 0.09, 0, Math.PI * 2); g.fill(); out();
      g.fillStyle = 'rgba(255,255,255,0.35)'; g.beginPath(); g.moveTo(c - S * 0.2, c - S * 0.22); g.quadraticCurveTo(c - S * 0.05, c - S * 0.28, c, c - S * 0.27); g.lineTo(c - S * 0.18, c + S * 0.05); g.closePath(); g.fill();
      break;
    }
    case 'bunker': {
      shadowUnder(g, S);
      g.fillStyle = lin(g, 0, c - S * 0.15, 0, c + S * 0.2, [[0, shade(color, 30)], [1, shade(color, -50)]]);
      g.beginPath(); g.arc(c, c + S * 0.2, S * 0.36, Math.PI, 0); g.lineTo(c + S * 0.2, c + S * 0.2); g.arc(c, c + S * 0.2, S * 0.2, 0, Math.PI, true); g.closePath(); g.fill(); out();
      g.strokeStyle = 'rgba(20,14,8,0.5)'; g.lineWidth = S * 0.015;
      for (let i = 1; i < 6; i++) { const a = Math.PI + (i / 6) * Math.PI; g.beginPath(); g.moveTo(c + Math.cos(a) * S * 0.2, c + S * 0.2 + Math.sin(a) * S * 0.2); g.lineTo(c + Math.cos(a) * S * 0.36, c + S * 0.2 + Math.sin(a) * S * 0.36); g.stroke(); }
      g.beginPath(); g.arc(c, c + S * 0.2, S * 0.28, Math.PI, 0); g.stroke();
      g.fillStyle = woodFill(g, c + S * 0.2, c + S * 0.27, '#5a4a3a'); g.fillRect(c - S * 0.42, c + S * 0.2, S * 0.84, S * 0.07);
      break;
    }
    case 'bazooka': case 'homing': {
      shadowUnder(g, S);
      g.translate(c, c); g.rotate(-0.42);
      g.fillStyle = lin(g, 0, -S * 0.1, 0, S * 0.1, [[0, shade(color, 60)], [0.3, shade(color, 20)], [0.6, color], [1, shade(color, -70)]]);
      roundRect(g, -S * 0.42, -S * 0.095, S * 0.78, S * 0.19, S * 0.05); g.fill(); out();
      g.fillStyle = metal(g, -S * 0.11, S * 0.11, '#3a3e44'); roundRect(g, -S * 0.46, -S * 0.11, S * 0.08, S * 0.22, S * 0.02); g.fill(); out(); roundRect(g, S * 0.33, -S * 0.11, S * 0.08, S * 0.22, S * 0.02); g.fill(); out();
      g.fillStyle = '#d8b040'; g.fillRect(-S * 0.12, -S * 0.095, S * 0.03, S * 0.19); g.fillRect(S * 0.12, -S * 0.095, S * 0.03, S * 0.19);
      g.fillStyle = metal(g, S * 0.05, S * 0.22, '#4a4a4a'); roundRect(g, -S * 0.06, S * 0.07, S * 0.07, S * 0.15, S * 0.02); g.fill(); out();
      g.fillStyle = metal(g, -S * 0.2, -S * 0.1, '#2a2e34'); roundRect(g, -S * 0.02, -S * 0.19, S * 0.14, S * 0.08, S * 0.02); g.fill(); out();
      spec(g, -S * 0.36, -S * 0.075, S * 0.66, S * 0.03);
      if (kind === 'homing') { g.fillStyle = lin(g, S * 0.41, 0, S * 0.56, 0, [[0, '#ff7a6a'], [1, '#9a1a10']]); g.beginPath(); g.moveTo(S * 0.41, -S * 0.08); g.quadraticCurveTo(S * 0.58, 0, S * 0.41, S * 0.08); g.fill(); out(); g.save(); g.fillStyle = '#ff3a3a'; g.shadowColor = '#ff3a3a'; g.shadowBlur = S * 0.08; g.beginPath(); g.arc(S * 0.05, -S * 0.15, S * 0.025, 0, Math.PI * 2); g.fill(); g.restore(); }
      else { g.fillStyle = '#111'; g.beginPath(); g.ellipse(S * 0.41, 0, S * 0.02, S * 0.08, 0, 0, Math.PI * 2); g.fill(); }
      break;
    }
    case 'airstrike': {
      shadowUnder(g, S);
      g.translate(c, c - S * 0.04);
      g.fillStyle = lin(g, 0, -S * 0.2, 0, -S * 0.04, [[0, shade(color, 50)], [1, shade(color, -50)]]);
      g.beginPath(); g.ellipse(0, -S * 0.12, S * 0.38, S * 0.075, 0, 0, Math.PI * 2); g.fill(); out();
      g.fillStyle = shade(color, -20); g.beginPath(); g.moveTo(-S * 0.08, -S * 0.12); g.lineTo(-S * 0.24, -S * 0.36); g.lineTo(-S * 0.14, -S * 0.36); g.lineTo(S * 0.08, -S * 0.12); g.closePath(); g.fill(); out();
      g.beginPath(); g.moveTo(-S * 0.06, -S * 0.1); g.lineTo(-S * 0.2, S * 0.04); g.lineTo(-S * 0.1, S * 0.04); g.lineTo(S * 0.08, -S * 0.1); g.fill(); out();
      g.fillStyle = 'rgba(180,230,255,0.9)'; g.beginPath(); g.ellipse(S * 0.22, -S * 0.15, S * 0.06, S * 0.03, 0, 0, Math.PI * 2); g.fill();
      for (const [x, y] of [[-0.16, 0.16], [0.02, 0.26], [0.2, 0.18]]) {
        g.fillStyle = metal(g, S * (y - 0.08), S * (y + 0.08), '#3a3e44'); g.beginPath(); g.ellipse(x * S, y * S, S * 0.045, S * 0.085, 0, 0, Math.PI * 2); g.fill(); out();
        g.fillStyle = '#a8302a'; g.fillRect(x * S - S * 0.045, y * S - S * 0.1, S * 0.09, S * 0.02);
      }
      break;
    }
    case 'grapple': {
      shadowUnder(g, S);
      g.translate(c, c); g.rotate(-0.7);
      g.strokeStyle = '#6a5a3a'; g.lineWidth = S * 0.045;
      g.beginPath(); g.moveTo(-S * 0.38, S * 0.12); g.bezierCurveTo(-S * 0.2, S * 0.32, -S * 0.05, -S * 0.1, S * 0.12, 0); g.stroke();
      g.strokeStyle = 'rgba(255,230,180,0.4)'; g.lineWidth = S * 0.012; g.setLineDash([S * 0.02, S * 0.02]);
      g.beginPath(); g.moveTo(-S * 0.38, S * 0.12); g.bezierCurveTo(-S * 0.2, S * 0.32, -S * 0.05, -S * 0.1, S * 0.12, 0); g.stroke(); g.setLineDash([]);
      g.fillStyle = metal(g, -S * 0.05, S * 0.05, '#5a6068'); roundRect(g, S * 0.1, -S * 0.05, S * 0.15, S * 0.1, S * 0.02); g.fill(); out();
      for (const a of [-0.95, 0, 0.95]) {
        g.save(); g.translate(S * 0.24, 0); g.rotate(a);
        g.fillStyle = metal(g, -S * 0.04, S * 0.08, '#c0c6ce');
        g.beginPath(); g.moveTo(0, -S * 0.03); g.quadraticCurveTo(S * 0.19, -S * 0.05, S * 0.21, S * 0.09); g.lineTo(S * 0.15, S * 0.04); g.quadraticCurveTo(S * 0.1, 0, 0, S * 0.03); g.closePath(); g.fill(); out();
        g.restore();
      }
      break;
    }
    case 'mask_gas': case 'mask_medic': case 'mask_visor': case 'mask_horn': case 'mask_crown':
    case 'mask_goggles': case 'mask_feathers': case 'mask_mech': case 'mask_hood': case 'mask_plague': case 'mask_warlord': case 'mask_panama': case 'mask_samurai': {
      const maskId = MASK_ART[kind]!;
      // a carved wooden display bust, so masks are shown worn
      const s = S * 0.27;
      g.translate(c - s * 0.15, c + s * 1.05);
      g.fillStyle = woodFill(g, s * 0.2, s * 0.9, '#5a3a24'); roundRect(g, -s * 0.8, s * 0.35, s * 1.6, s * 0.45, s * 0.1); g.fill(); out();
      const bg = g.createRadialGradient(-s * 0.35, -s * 1.45, s * 0.1, 0, -s, s * 1.1); bg.addColorStop(0, '#d8b890'); bg.addColorStop(0.6, '#a07850'); bg.addColorStop(1, '#5a3e24');
      g.fillStyle = bg; g.beginPath(); g.ellipse(0, -s, s, s, 0, 0, Math.PI * 2); g.fill(); out();
      g.fillStyle = '#7a5434'; g.fillRect(-s * 0.25, -s * 0.05, s * 0.5, s * 0.42);
      g.fillStyle = 'rgba(40,24,12,0.5)'; g.beginPath(); g.arc(s * 0.05, -s * 1.3, s * 0.1, 0, Math.PI * 2); g.arc(s * 0.5, -s * 1.3, s * 0.1, 0, Math.PI * 2); g.fill();
      drawMask(g, maskId, s, -s, color);
      break;
    }
    case 'fang': {
      shadowUnder(g, S);
      g.strokeStyle = '#3a2a1a'; g.lineWidth = S * 0.025; g.beginPath(); g.moveTo(c - S * 0.3, c - S * 0.34); g.quadraticCurveTo(c, c - S * 0.42, c + S * 0.3, c - S * 0.32); g.stroke();
      g.fillStyle = lin(g, c - S * 0.2, 0, c + S * 0.2, 0, [[0, '#fffaf0'], [0.6, '#e8dcc0'], [1, '#a89a7a']]);
      g.beginPath(); g.moveTo(c - S * 0.18, c - S * 0.3); g.quadraticCurveTo(c + S * 0.24, c - S * 0.32, c + S * 0.18, c - S * 0.2); g.quadraticCurveTo(c + S * 0.05, c + S * 0.1, c - S * 0.02, c + S * 0.4); g.quadraticCurveTo(c - S * 0.13, c + S * 0.05, c - S * 0.18, c - S * 0.3); g.fill(); out();
      g.fillStyle = lin(g, 0, c, 0, c + S * 0.4, [[0, 'rgba(160,20,30,0)'], [1, color]]); g.beginPath(); g.moveTo(c - S * 0.08, c + S * 0.05); g.quadraticCurveTo(c + S * 0.06, c + S * 0.1, c - S * 0.02, c + S * 0.4); g.quadraticCurveTo(c - S * 0.1, c + S * 0.2, c - S * 0.08, c + S * 0.05); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.7)'; g.beginPath(); g.ellipse(c - S * 0.08, c - S * 0.14, S * 0.03, S * 0.1, 0.2, 0, Math.PI * 2); g.fill();
      g.save(); g.fillStyle = color; g.shadowColor = color; g.shadowBlur = S * 0.06; g.beginPath(); g.arc(c - S * 0.02, c + S * 0.4, S * 0.03, 0, Math.PI * 2); g.fill(); g.restore();
      break;
    }
    case 'idol_blood': {
      shadowUnder(g, S);
      g.fillStyle = lin(g, c - S * 0.2, 0, c + S * 0.2, 0, [[0, '#f0e4c8'], [1, '#8a7a5a']]);
      g.beginPath(); g.moveTo(c - S * 0.16, c + S * 0.36); g.lineTo(c - S * 0.2, c - S * 0.1); g.quadraticCurveTo(c, c - S * 0.42, c + S * 0.2, c - S * 0.1); g.lineTo(c + S * 0.16, c + S * 0.36); g.closePath(); g.fill(); out();
      g.fillStyle = '#2a1410'; g.beginPath(); g.ellipse(c - S * 0.07, c - S * 0.08, S * 0.04, S * 0.05, 0, 0, Math.PI * 2); g.ellipse(c + S * 0.07, c - S * 0.08, S * 0.04, S * 0.05, 0, 0, Math.PI * 2); g.fill();
      g.strokeStyle = metal(g, c - S * 0.05, c + S * 0.3, color); g.lineWidth = S * 0.05;
      for (const y of [0.08, 0.24]) { g.beginPath(); g.moveTo(c - S * 0.18, c + S * y); g.lineTo(c + S * 0.18, c + S * y); g.stroke(); }
      g.save(); g.fillStyle = '#ff3040'; g.shadowColor = '#ff3040'; g.shadowBlur = S * 0.1; gemShape(g, c, c - S * 0.3, S * 0.07, '#d82030'); g.restore();
      break;
    }
    case 'core': case 'core_titan': {
      if (kind === 'core' && color === getItem('heavy_core')?.color && drawSvgGearIcon(g, 'heavy_core', [2, 102, 137, 136], S)) break;
      if (kind === 'core_titan' && color === getItem('titan_core')?.color && drawSvgGearIcon(g, 'titan_core', [2, 54, 120, 184], S)) break;
      // shields: Heavy Shield (riveted iron) and Titan Shield (blue steel, gold trim, glowing heart-stone)
      shadowUnder(g, S);
      const titan = kind === 'core_titan';
      const w = S * 0.36, top = c - S * 0.4, bot = c + S * 0.42;
      const shape = () => { g.beginPath(); g.moveTo(c - w, top + S * 0.06); g.quadraticCurveTo(c, top - S * 0.06, c + w, top + S * 0.06); g.lineTo(c + w, c + S * 0.02); g.quadraticCurveTo(c + w * 0.9, c + S * 0.3, c, bot); g.quadraticCurveTo(c - w * 0.9, c + S * 0.3, c - w, c + S * 0.02); g.closePath(); };
      // rim
      shape(); g.fillStyle = lin(g, c - w, 0, c + w, 0, titan ? [[0, '#fff0a0'], [0.5, '#e0a820'], [1, '#7a5208']] : [[0, '#d8dde2'], [0.5, '#8a9098'], [1, '#3a3e44']]); g.fill(); out();
      // face, inset
      g.save(); g.translate(c, c); g.scale(0.82, 0.84); g.translate(-c, -c + S * 0.01); shape(); g.restore();
      g.fillStyle = lin(g, c - w, top, c + w, bot, titan ? [[0, '#8ac8f0'], [0.45, '#3a7ab8'], [1, '#14365a']] : [[0, '#9aa0a8'], [0.45, '#5a6068'], [1, '#2a2e34']]); g.fill();
      g.strokeStyle = 'rgba(0,0,0,0.45)'; g.lineWidth = lw; g.stroke();
      // highlight sweep
      g.fillStyle = 'rgba(255,255,255,0.28)'; g.beginPath(); g.moveTo(c - w * 0.7, top + S * 0.08); g.quadraticCurveTo(c - w * 0.2, top + S * 0.02, c, top + S * 0.05); g.lineTo(c - w * 0.55, c + S * 0.12); g.closePath(); g.fill();
      if (titan) {
        // gold cross band and a glowing heart-stone
        g.fillStyle = lin(g, 0, top, 0, bot, [[0, '#fff0a0'], [1, '#b88010']]);
        g.fillRect(c - S * 0.045, top + S * 0.06, S * 0.09, bot - top - S * 0.14); g.fillRect(c - w * 0.78, c - S * 0.1, w * 1.56, S * 0.08);
        g.save(); g.shadowColor = '#6ac8ff'; g.shadowBlur = S * 0.14; gemShape(g, c, c - S * 0.06, S * 0.1, '#6ad0ff'); g.restore();
      } else {
        // central iron boss and rivets around the face
        const bg = g.createRadialGradient(c - S * 0.04, c - S * 0.08, 1, c, c - S * 0.04, S * 0.12); bg.addColorStop(0, '#ffffff'); bg.addColorStop(0.35, '#c0c6cc'); bg.addColorStop(1, '#4a4e54');
        g.fillStyle = bg; g.beginPath(); g.arc(c, c - S * 0.04, S * 0.11, 0, Math.PI * 2); g.fill(); out();
        for (const [x, y] of [[-0.25, -0.26], [0.25, -0.26], [-0.26, 0.04], [0.26, 0.04], [0, 0.3], [-0.14, 0.2], [0.14, 0.2]]) screw(g, c + x * S, c + y * S, S * 0.024);
      }
      break;
    }
    case 'gem': {
      shadowUnder(g, S);
      g.save(); g.shadowColor = color; g.shadowBlur = S * 0.15; gemShape(g, c, c, S * 0.32, color); g.restore(); break;
    }
    case 'feather': {
      shadowUnder(g, S);
      g.translate(c, c); g.rotate(0.6);
      g.fillStyle = lin(g, -S * 0.12, 0, S * 0.12, 0, [[0, shade(color, 30)], [0.5, color], [1, shade(color, -50)]]);
      g.beginPath(); g.moveTo(0, -S * 0.4); g.bezierCurveTo(S * 0.18, -S * 0.25, S * 0.15, S * 0.2, 0, S * 0.32); g.bezierCurveTo(-S * 0.15, S * 0.2, -S * 0.16, -S * 0.25, 0, -S * 0.4); g.fill(); out();
      g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 0.8;
      for (let i = -6; i <= 6; i++) { const y = i * S * 0.05; g.beginPath(); g.moveTo(0, y); g.lineTo(S * 0.13 * Math.cos(i * 0.2), y - S * 0.06); g.moveTo(0, y); g.lineTo(-S * 0.13 * Math.cos(i * 0.2), y - S * 0.06); g.stroke(); }
      g.strokeStyle = '#f0f0e8'; g.lineWidth = S * 0.02; g.beginPath(); g.moveTo(0, -S * 0.38); g.lineTo(0, S * 0.45); g.stroke();
      break;
    }
    case 'scrap': {
      shadowUnder(g, S);
      // gear
      g.translate(c - S * 0.06, c - S * 0.02);
      g.fillStyle = metal(g, -S * 0.3, S * 0.3, color);
      g.beginPath(); for (let i = 0; i < 20; i++) { const a = (i / 20) * Math.PI * 2; const r = i % 2 ? S * 0.21 : S * 0.28; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.fill(); out();
      g.fillStyle = '#2a2e34'; g.beginPath(); g.arc(0, 0, S * 0.08, 0, Math.PI * 2); g.fill(); out();
      g.strokeStyle = 'rgba(120,60,20,0.5)'; g.lineWidth = S * 0.03; g.beginPath(); g.arc(S * 0.08, S * 0.06, S * 0.1, 0.2, 1.6); g.stroke();
      // bolt
      g.translate(S * 0.2, S * 0.2); g.rotate(-0.6);
      g.fillStyle = metal(g, -S * 0.03, S * 0.03, '#8a8f96'); roundRect(g, -S * 0.02, -S * 0.025, S * 0.2, S * 0.05, S * 0.01); g.fill(); out();
      g.fillStyle = metal(g, -S * 0.06, S * 0.06, '#6a7078'); g.beginPath(); for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; g.lineTo(-S * 0.04 + Math.cos(a) * S * 0.06, Math.sin(a) * S * 0.06); } g.closePath(); g.fill(); out();
      break;
    }
    case 'powder': {
      shadowUnder(g, S);
      // cloth sack, tied at the neck, black powder spilling out
      g.fillStyle = lin(g, c - S * 0.3, 0, c + S * 0.3, 0, [[0, '#d8c49a'], [0.5, '#b89a6a'], [1, '#6a5232']]);
      g.beginPath(); g.moveTo(c - S * 0.1, c - S * 0.16);
      g.bezierCurveTo(c - S * 0.38, c - S * 0.05, c - S * 0.36, c + S * 0.36, c, c + S * 0.36);
      g.bezierCurveTo(c + S * 0.36, c + S * 0.36, c + S * 0.38, c - S * 0.05, c + S * 0.1, c - S * 0.16); g.closePath(); g.fill(); out();
      g.strokeStyle = 'rgba(70,50,25,0.35)'; g.lineWidth = S * 0.012;
      for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(c - S * 0.25, c - S * 0.02 + i * S * 0.06); g.lineTo(c + S * 0.25, c - S * 0.02 + i * S * 0.06); g.stroke(); }
      g.fillStyle = 'rgba(40,30,20,0.85)'; g.font = `900 ${Math.round(S * 0.14)}px serif`; g.textAlign = 'center'; g.fillText('✹', c, c + S * 0.2);
      g.fillStyle = lin(g, c - S * 0.14, c - S * 0.34, c + S * 0.14, c - S * 0.16, [[0, '#d8c49a'], [1, '#8a7048']]);
      g.beginPath(); g.moveTo(c - S * 0.1, c - S * 0.16); g.lineTo(c - S * 0.16, c - S * 0.32); g.lineTo(c, c - S * 0.26); g.lineTo(c + S * 0.16, c - S * 0.32); g.lineTo(c + S * 0.1, c - S * 0.16); g.closePath(); g.fill(); out();
      g.strokeStyle = '#7a2a1a'; g.lineWidth = S * 0.035; g.beginPath(); g.moveTo(c - S * 0.11, c - S * 0.17); g.lineTo(c + S * 0.11, c - S * 0.17); g.stroke();
      g.fillStyle = color; for (const [x, y, r] of [[0.3, 0.33, 0.04], [0.36, 0.36, 0.025], [0.24, 0.37, 0.03]]) { g.beginPath(); g.arc(c + S * x - S * 0.02, c + S * y - S * 0.02, S * r, 0, Math.PI * 2); g.fill(); }
      break;
    }
    case 'wire': {
      shadowUnder(g, S);
      // wooden spool with copper windings
      const sx = c, sy = c + S * 0.02;
      g.fillStyle = woodFill(g, sy - S * 0.3, sy + S * 0.3, '#8a5a32');
      for (const dx of [-0.24, 0.24]) { g.beginPath(); g.ellipse(sx + S * dx, sy, S * 0.07, S * 0.3, 0, 0, Math.PI * 2); g.fill(); out(); }
      g.fillStyle = metal(g, sy - S * 0.22, sy + S * 0.22, color); g.fillRect(sx - S * 0.22, sy - S * 0.22, S * 0.44, S * 0.44); out();
      g.strokeStyle = shade(color, -55); g.lineWidth = S * 0.012;
      for (let i = 0; i < 13; i++) { const x = sx - S * 0.2 + i * S * 0.033; g.beginPath(); g.moveTo(x, sy - S * 0.22); g.lineTo(x + S * 0.02, sy + S * 0.22); g.stroke(); }
      spec(g, sx - S * 0.2, sy - S * 0.14, S * 0.4, S * 0.04);
      g.fillStyle = woodFill(g, sy - S * 0.3, sy + S * 0.3, '#a06a3a'); g.beginPath(); g.ellipse(sx + S * 0.24, sy, S * 0.07, S * 0.3, 0, 0, Math.PI * 2); g.fill(); out();
      g.fillStyle = '#3a2414'; g.beginPath(); g.ellipse(sx + S * 0.24, sy, S * 0.025, S * 0.07, 0, 0, Math.PI * 2); g.fill();
      g.strokeStyle = color; g.lineWidth = S * 0.025; g.beginPath(); g.moveTo(sx - S * 0.2, sy + S * 0.2); g.bezierCurveTo(sx - S * 0.3, sy + S * 0.4, sx - S * 0.05, sy + S * 0.42, sx - S * 0.34, sy + S * 0.3); g.stroke();
      break;
    }
    case 'hide': {
      shadowUnder(g, S);
      // stretched leather pelt with stitched edge
      const hp = new Path2D();
      hp.moveTo(c - S * 0.3, c - S * 0.28); hp.quadraticCurveTo(c, c - S * 0.2, c + S * 0.3, c - S * 0.3);
      hp.quadraticCurveTo(c + S * 0.24, c - S * 0.05, c + S * 0.36, c + S * 0.1); hp.quadraticCurveTo(c + S * 0.2, c + S * 0.2, c + S * 0.26, c + S * 0.36);
      hp.quadraticCurveTo(c, c + S * 0.26, c - S * 0.26, c + S * 0.36); hp.quadraticCurveTo(c - S * 0.2, c + S * 0.2, c - S * 0.36, c + S * 0.1);
      hp.quadraticCurveTo(c - S * 0.24, c - S * 0.05, c - S * 0.3, c - S * 0.28); hp.closePath();
      const rg = g.createRadialGradient(c - S * 0.1, c - S * 0.1, S * 0.02, c, c, S * 0.42); rg.addColorStop(0, shade(color, 45)); rg.addColorStop(0.6, color); rg.addColorStop(1, shade(color, -55));
      g.fillStyle = rg; g.fill(hp); g.strokeStyle = ink; g.lineWidth = lw; g.stroke(hp);
      g.save(); g.clip(hp); g.fillStyle = 'rgba(40,20,5,0.18)'; for (let i = 0; i < 26; i++) { g.beginPath(); g.arc(c + (Math.sin(i * 7.1) * 0.3) * S, c + (Math.cos(i * 3.3) * 0.28) * S, S * 0.02, 0, Math.PI * 2); g.fill(); } g.restore();
      g.setLineDash([S * 0.03, S * 0.025]); g.strokeStyle = '#f0d8a8'; g.lineWidth = S * 0.012;
      g.save(); g.translate(c, c + S * 0.03); g.scale(0.82, 0.82); g.translate(-c, -c - S * 0.03); g.stroke(hp); g.restore(); g.setLineDash([]);
      break;
    }
    case 'oil': {
      shadowUnder(g, S);
      // tin can with spout and handle, amber oil drip
      g.fillStyle = metal(g, 0, 0, '#808890');
      g.fillStyle = lin(g, c - S * 0.24, 0, c + S * 0.24, 0, [[0, '#5a6066'], [0.25, '#d8dde2'], [0.5, '#9aa2aa'], [1, '#3a4046']]);
      roundRect(g, c - S * 0.24, c - S * 0.18, S * 0.48, S * 0.52, S * 0.05); g.fill(); out();
      g.fillStyle = lin(g, 0, c - S * 0.02, 0, c + S * 0.2, [[0, shade(color, 30)], [1, shade(color, -40)]]); g.fillRect(c - S * 0.24, c - S * 0.02, S * 0.48, S * 0.2);
      g.fillStyle = '#2a2014'; g.font = `900 ${Math.round(S * 0.1)}px serif`; g.textAlign = 'center'; g.fillText('OIL', c, c + S * 0.12);
      g.strokeStyle = 'rgba(0,0,0,0.35)'; g.lineWidth = S * 0.012; g.beginPath(); g.moveTo(c - S * 0.1, c + S * 0.22); g.lineTo(c - S * 0.04, c + S * 0.3); g.stroke();
      g.fillStyle = lin(g, 0, c - S * 0.28, 0, c - S * 0.18, [[0, '#d8dde2'], [1, '#5a6066']]); g.beginPath(); g.moveTo(c + S * 0.08, c - S * 0.18); g.lineTo(c + S * 0.3, c - S * 0.36); g.lineTo(c + S * 0.34, c - S * 0.32); g.lineTo(c + S * 0.18, c - S * 0.18); g.closePath(); g.fill(); out();
      g.strokeStyle = '#3a4046'; g.lineWidth = S * 0.035; g.beginPath(); g.arc(c - S * 0.05, c - S * 0.2, S * 0.13, Math.PI, 0); g.stroke();
      g.fillStyle = color; g.beginPath(); g.moveTo(c + S * 0.33, c - S * 0.32); g.quadraticCurveTo(c + S * 0.38, c - S * 0.2, c + S * 0.34, c - S * 0.16); g.quadraticCurveTo(c + S * 0.3, c - S * 0.2, c + S * 0.33, c - S * 0.32); g.fill();
      break;
    }
    case 'crystal': {
      shadowUnder(g, S);
      g.save(); g.shadowColor = color; g.shadowBlur = S * 0.12;
      for (const [dx, h, w, a] of [[-0.14, 0.42, 0.1, -0.35], [0.14, 0.38, 0.09, 0.3], [0, 0.62, 0.13, 0]] as const) {
        g.save(); g.translate(c + S * dx, c + S * 0.32); g.rotate(a);
        g.fillStyle = lin(g, -S * w, 0, S * w, 0, [[0, shade(color, 70)], [0.5, color], [1, shade(color, -70)]]);
        g.beginPath(); g.moveTo(-S * w, 0); g.lineTo(-S * w, -S * h * 0.7); g.lineTo(0, -S * h); g.lineTo(S * w, -S * h * 0.7); g.lineTo(S * w, 0); g.closePath(); g.fill(); out();
        g.fillStyle = 'rgba(255,255,255,0.45)'; g.beginPath(); g.moveTo(-S * w * 0.6, -S * h * 0.1); g.lineTo(-S * w * 0.6, -S * h * 0.7); g.lineTo(0, -S * h * 0.95); g.lineTo(-S * w * 0.1, -S * h * 0.6); g.closePath(); g.fill();
        g.restore();
      }
      g.restore();
      g.fillStyle = lin(g, 0, c + S * 0.28, 0, c + S * 0.4, [[0, '#7a7a80'], [1, '#3a3a40']]); g.beginPath(); g.ellipse(c, c + S * 0.33, S * 0.26, S * 0.07, 0, 0, Math.PI * 2); g.fill(); out();
      break;
    }
    case 'toxin': {
      shadowUnder(g, S);
      const glass = new Path2D(); glass.moveTo(c - S * 0.07, c - S * 0.28); glass.lineTo(c - S * 0.07, c - S * 0.12); glass.bezierCurveTo(c - S * 0.3, c - S * 0.05, c - S * 0.3, c + S * 0.36, c, c + S * 0.36); glass.bezierCurveTo(c + S * 0.3, c + S * 0.36, c + S * 0.3, c - S * 0.05, c + S * 0.07, c - S * 0.12); glass.lineTo(c + S * 0.07, c - S * 0.28); glass.closePath();
      g.save(); g.clip(glass);
      g.fillStyle = 'rgba(200,230,220,0.25)'; g.fillRect(0, 0, S, S);
      g.save(); g.shadowColor = color; g.shadowBlur = S * 0.1;
      g.fillStyle = lin(g, 0, c + S * 0.02, 0, c + S * 0.36, [[0, shade(color, 40)], [1, shade(color, -60)]]); g.fillRect(c - S * 0.3, c + S * 0.04, S * 0.6, S * 0.4); g.restore();
      g.fillStyle = 'rgba(255,255,255,0.6)'; for (const [x, y, r] of [[-0.06, 0.15, 0.03], [0.07, 0.24, 0.02], [0.02, 0.1, 0.015]]) { g.beginPath(); g.arc(c + S * x, c + S * y, S * r, 0, Math.PI * 2); g.fill(); }
      g.restore();
      g.strokeStyle = ink; g.lineWidth = lw; g.stroke(glass);
      g.fillStyle = 'rgba(255,255,255,0.55)'; g.beginPath(); g.ellipse(c - S * 0.13, c + S * 0.08, S * 0.03, S * 0.1, 0.3, 0, Math.PI * 2); g.fill();
      g.fillStyle = woodFill(g, c - S * 0.38, c - S * 0.27, '#8a6a4a'); roundRect(g, c - S * 0.09, c - S * 0.38, S * 0.18, S * 0.12, S * 0.03); g.fill(); out();
      g.fillStyle = '#f0e8d0'; g.fillRect(c - S * 0.1, c + S * 0.12, S * 0.2, S * 0.1); g.fillStyle = '#2a2a20'; g.font = `900 ${Math.round(S * 0.08)}px sans-serif`; g.textAlign = 'center'; g.fillText('☠', c, c + S * 0.2);
      break;
    }
    case 'eye': {
      shadowUnder(g, S);
      g.fillStyle = metal(g, c - S * 0.24, c + S * 0.24, '#5a4a7a');
      g.beginPath(); g.moveTo(c - S * 0.4, c); g.quadraticCurveTo(c, c - S * 0.36, c + S * 0.4, c); g.quadraticCurveTo(c, c + S * 0.36, c - S * 0.4, c); g.fill(); out();
      g.fillStyle = '#0a0614'; g.beginPath(); g.moveTo(c - S * 0.32, c); g.quadraticCurveTo(c, c - S * 0.27, c + S * 0.32, c); g.quadraticCurveTo(c, c + S * 0.27, c - S * 0.32, c); g.fill();
      g.save(); g.shadowColor = color; g.shadowBlur = S * 0.15;
      const ig = g.createRadialGradient(c - S * 0.04, c - S * 0.04, 1, c, c, S * 0.15); ig.addColorStop(0, '#ffffff'); ig.addColorStop(0.4, color); ig.addColorStop(1, shade(color, -80));
      g.fillStyle = ig; g.beginPath(); g.arc(c, c, S * 0.15, 0, Math.PI * 2); g.fill(); g.restore();
      g.fillStyle = '#000'; g.beginPath(); g.ellipse(c, c, S * 0.035, S * 0.12, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.85)'; g.beginPath(); g.arc(c - S * 0.06, c - S * 0.06, S * 0.03, 0, Math.PI * 2); g.fill();
      break;
    }
    case 'skull': {
      shadowUnder(g, S);
      g.fillStyle = lin(g, c - S * 0.3, c - S * 0.3, c + S * 0.3, c + S * 0.3, [[0, shade(color, 60)], [0.5, color], [1, shade(color, -60)]]);
      g.beginPath(); g.arc(c, c - S * 0.05, S * 0.26, Math.PI * 0.85, Math.PI * 0.15); g.lineTo(c + S * 0.15, c + S * 0.28); g.lineTo(c - S * 0.15, c + S * 0.28); g.closePath(); g.fill(); out();
      g.fillStyle = '#1a1008'; g.beginPath(); g.ellipse(c - S * 0.1, c - S * 0.04, S * 0.07, S * 0.08, 0.2, 0, Math.PI * 2); g.ellipse(c + S * 0.1, c - S * 0.04, S * 0.07, S * 0.08, -0.2, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.moveTo(c, c + S * 0.06); g.lineTo(c - S * 0.03, c + S * 0.12); g.lineTo(c + S * 0.03, c + S * 0.12); g.fill();
      g.strokeStyle = '#1a1008'; g.lineWidth = S * 0.015; for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(c + i * S * 0.05, c + S * 0.18); g.lineTo(c + i * S * 0.05, c + S * 0.27); g.stroke(); }
      // thorny vines
      g.strokeStyle = '#3a5a1a'; g.lineWidth = S * 0.03; g.beginPath(); g.moveTo(c - S * 0.32, c + S * 0.2); g.bezierCurveTo(c - S * 0.1, c - S * 0.45, c + S * 0.2, c - S * 0.4, c + S * 0.32, c - S * 0.05); g.stroke();
      g.fillStyle = '#5a7a2a'; for (const t of [0.2, 0.45, 0.7]) { const x = c - S * 0.32 + S * 0.64 * t, y = c + S * 0.2 - Math.sin(t * Math.PI) * S * 0.45; g.beginPath(); g.moveTo(x, y); g.lineTo(x + S * 0.04, y - S * 0.06); g.lineTo(x + S * 0.06, y); g.fill(); }
      break;
    }
  }
  g.restore();
}

const cache = new Map<string, string>();
export function iconURL(it: Pick<Item, 'icon' | 'color'>, size = 64): string {
  const key = `${it.icon}|${it.color}|${size}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const cv = document.createElement('canvas');
  cv.width = size; cv.height = size;
  drawIcon(cv.getContext('2d')!, it.icon, it.color, size);
  const url = cv.toDataURL();
  if (artReady()) cache.set(key, url); // drawn from an SVG that is still loading: draw it again next time
  return url;
}

/** A mask without its display bust, in the same box as its icon, so it can be laid over the Wardrobe's mannequin. */
export function maskURL(it: Item, size = 64): string {
  const key = `alone|${it.id}|${size}`, hit = cache.get(key);
  if (hit) return hit;
  const cv = document.createElement('canvas');
  cv.width = size; cv.height = size;
  const g = cv.getContext('2d')!, s = size * 0.27;
  g.translate(size / 2 - s * 0.15, size / 2 + s * 1.05);
  drawMask(g, MASK_ART[it.icon] ?? it.id, s, -s, it.color);
  const url = cv.toDataURL();
  if (artReady()) cache.set(key, url);
  return url;
}
