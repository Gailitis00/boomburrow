/**
 * Procedural item icons (masks, artifacts, materials, currencies), rendered once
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

/** Weapon icons (src/assets/weapons/<item id>.svg, made by tools/weapons). */
const WEAPONS = import.meta.glob<string>(['../assets/weapons/*.svg', '!../assets/weapons/*.{match,shot,empty}.svg'], { eager: true, query: '?url', import: 'default' });
export const weaponIcon = (id: string): string | undefined => WEAPONS[`../assets/weapons/${id}.svg`];

/** Masks with a picture of their own, stand included (src/assets/mask-icons/<item id>.svg). */
const MASK_PICTURES = import.meta.glob<string>('../assets/mask-icons/*.svg', { eager: true, query: '?url', import: 'default' });
export const maskPicture = (id: string): string | undefined => MASK_PICTURES[`../assets/mask-icons/${id}.svg`];

const cache = new Map<string, string>();
export function iconURL(it: Pick<Item, 'icon' | 'color'> & { id?: string }, size = 64): string {
  const weapon = it.icon === 'weapon' && it.id ? weaponIcon(it.id) : undefined;
  if (weapon) return weapon;
  const mask = it.id ? maskPicture(it.id) : undefined;
  if (mask) return mask;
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
