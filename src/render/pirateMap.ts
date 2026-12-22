/** Procedural treasure-map background for the boss chain: aged parchment, sea, islands under each boss, compass rose, burnt edges. */
import { makeRng } from '../math/rng';

const cache = new Map<string, string>();

export function pirateMapURL(nodes: { x: number; y: number }[], W = 1100, H = 680, seed = 0): string {
  const key = `${W}x${H}|${seed}|${nodes.map((n) => `${n.x},${n.y}`).join(';')}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const g = cv.getContext('2d')!;
  const rnd = makeRng(1337 + seed * 7919);

  // parchment sea
  const base = g.createRadialGradient(W * 0.5, H * 0.45, 40, W * 0.5, H * 0.5, W * 0.75);
  base.addColorStop(0, '#ecdcb0'); base.addColorStop(0.6, '#dcc48e'); base.addColorStop(1, '#a8834e');
  g.fillStyle = base; g.fillRect(0, 0, W, H);
  // fibres and speckles
  for (let i = 0; i < 2600; i++) {
    g.fillStyle = `rgba(${rnd() < 0.5 ? '90,60,30' : '255,245,220'},${0.04 + rnd() * 0.08})`;
    g.fillRect(rnd() * W, rnd() * H, 1 + rnd() * 2, 1);
  }
  // stains
  for (let i = 0; i < 9; i++) {
    const x = rnd() * W, y = rnd() * H, r = 30 + rnd() * 90;
    const st = g.createRadialGradient(x, y, r * 0.2, x, y, r);
    st.addColorStop(0, 'rgba(120,80,30,0.0)'); st.addColorStop(0.8, 'rgba(120,80,30,0.10)'); st.addColorStop(1, 'rgba(120,80,30,0)');
    g.fillStyle = st; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  // sea waves
  g.strokeStyle = 'rgba(60,90,110,0.28)'; g.lineWidth = 1.4;
  for (let i = 0; i < 90; i++) {
    const x = rnd() * W, y = rnd() * H;
    if (nodes.some((n) => Math.hypot(n.x * W - x, n.y * H - y) < 80)) continue;
    g.beginPath();
    for (let k = 0; k < 3; k++) { g.moveTo(x + k * 12, y); g.quadraticCurveTo(x + k * 12 + 3, y - 4, x + k * 12 + 6, y); g.quadraticCurveTo(x + k * 12 + 9, y + 4, x + k * 12 + 12, y); }
    g.stroke();
  }

  // islands under each boss
  nodes.forEach((n, idx) => {
    const cx = n.x * W, cy = n.y * H;
    const pts: [number, number][] = [];
    const R = 62 + rnd() * 14, steps = 22;
    for (let i = 0; i < steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      const r = R * (0.78 + rnd() * 0.38);
      pts.push([cx + Math.cos(a) * r * 1.25, cy + Math.sin(a) * r * 0.85]);
    }
    const path = () => {
      g.beginPath();
      for (let i = 0; i < pts.length; i++) {
        const [x, y] = pts[i], [nx, ny] = pts[(i + 1) % pts.length];
        if (i === 0) g.moveTo((x + nx) / 2, (y + ny) / 2); else g.quadraticCurveTo(x, y, (x + nx) / 2, (y + ny) / 2);
      }
      const [x0, y0] = pts[0], [x1, y1] = pts[1];
      g.quadraticCurveTo(x0, y0, (x0 + x1) / 2, (y0 + y1) / 2);
      g.closePath();
    };
    // shallow-water rings
    g.save();
    for (const [w, a] of [[16, 0.10], [9, 0.16]] as const) { path(); g.strokeStyle = `rgba(50,100,120,${a})`; g.lineWidth = w; g.stroke(); }
    path();
    const land = g.createRadialGradient(cx - 15, cy - 15, 5, cx, cy, R * 1.3);
    land.addColorStop(0, '#d9bf82'); land.addColorStop(1, '#b8945a');
    g.fillStyle = land; g.fill();
    g.strokeStyle = '#5a3a1e'; g.lineWidth = 2.2; g.stroke();
    g.clip();
    // hatching on the shadow side
    g.strokeStyle = 'rgba(90,60,30,0.25)'; g.lineWidth = 1;
    for (let k = -R * 2; k < R * 2; k += 6) { g.beginPath(); g.moveTo(cx + k, cy + R); g.lineTo(cx + k + R, cy); g.stroke(); }
    g.restore();
    // little ink drawings: mountains or palms around the edge
    const kind = idx % 3;
    for (let j = 0; j < 3; j++) {
      const a = rnd() * Math.PI * 2, d = R * 0.95;
      const x = cx + Math.cos(a) * d * 1.1, y = cy + Math.sin(a) * d * 0.62;
      g.strokeStyle = '#4a2e16'; g.lineWidth = 1.5; g.fillStyle = 'rgba(120,90,50,0.5)';
      if (kind === 0) { g.beginPath(); g.moveTo(x - 9, y + 5); g.lineTo(x, y - 9); g.lineTo(x + 9, y + 5); g.closePath(); g.fill(); g.stroke(); }
      else if (kind === 1) { g.beginPath(); g.moveTo(x, y + 6); g.quadraticCurveTo(x + 2, y - 2, x, y - 9); g.stroke(); for (const s of [-1, 1]) { g.beginPath(); g.moveTo(x, y - 9); g.quadraticCurveTo(x + s * 6, y - 13, x + s * 10, y - 7); g.stroke(); } }
      else { g.beginPath(); g.arc(x, y, 4, 0, Math.PI * 2); g.fill(); g.stroke(); }
    }
  });

  // compass rose
  const rose = (x: number, y: number, r: number) => {
    g.save(); g.translate(x, y);
    g.strokeStyle = '#4a2e16'; g.lineWidth = 1.5;
    g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.arc(0, 0, r * 0.82, 0, Math.PI * 2); g.stroke();
    for (let i = 0; i < 8; i++) {
      g.save(); g.rotate((i * Math.PI) / 4);
      const L = i % 2 ? r * 0.62 : r * 1.12;
      g.fillStyle = i % 2 ? '#c8a868' : '#8a2a1a';
      g.beginPath(); g.moveTo(0, -L); g.lineTo(r * 0.13, 0); g.lineTo(0, r * 0.1); g.lineTo(-r * 0.13, 0); g.closePath(); g.fill(); g.stroke();
      g.restore();
    }
    g.fillStyle = '#4a2e16'; g.font = `bold ${Math.round(r * 0.36)}px Georgia, serif`; g.textAlign = 'center';
    g.fillText('N', 0, -r * 1.2);
    g.restore();
  };
  rose(seed % 2 ? W * 0.07 : W * 0.93, H * 0.13, 46);

  // a small ship
  const ship = (x: number, y: number) => {
    g.save(); g.translate(x, y); g.strokeStyle = '#4a2e16'; g.lineWidth = 1.6; g.fillStyle = 'rgba(110,70,35,0.55)';
    g.beginPath(); g.moveTo(-22, 0); g.lineTo(22, 0); g.lineTo(15, 10); g.lineTo(-15, 10); g.closePath(); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -30); g.stroke();
    g.fillStyle = 'rgba(245,232,200,0.9)'; g.beginPath(); g.moveTo(2, -28); g.quadraticCurveTo(18, -16, 2, -4); g.closePath(); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(-2, -26); g.quadraticCurveTo(-14, -16, -2, -6); g.closePath(); g.fill(); g.stroke();
    g.restore();
  };
  ship(W * (0.2 + seed * 0.22), H * 0.92);

  // folds
  g.strokeStyle = 'rgba(90,60,30,0.18)'; g.lineWidth = 2;
  for (const fx of [W / 3, (2 * W) / 3]) { g.beginPath(); g.moveTo(fx, 0); g.lineTo(fx + 4, H); g.stroke(); }
  g.beginPath(); g.moveTo(0, H / 2); g.lineTo(W, H / 2 - 3); g.stroke();

  // burnt, torn edges
  const edge = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.62);
  edge.addColorStop(0, 'rgba(60,30,10,0)'); edge.addColorStop(0.8, 'rgba(60,30,10,0.35)'); edge.addColorStop(1, 'rgba(30,14,4,0.8)');
  g.fillStyle = edge; g.fillRect(0, 0, W, H);
  g.fillStyle = '#1a1009';
  const torn = (len: number, fn: (t: number, d: number) => [number, number]) => {
    g.beginPath(); const [sx, sy] = fn(0, 0); g.moveTo(sx, sy);
    for (let t = 0; t <= len; t += 10) { const [x, y] = fn(t, 3 + rnd() * 9); g.lineTo(x, y); }
    const [ex, ey] = fn(len, 0); g.lineTo(ex, ey); g.closePath(); g.fill();
  };
  torn(W, (t, d) => [t, d]); torn(W, (t, d) => [t, H - d]); torn(H, (t, d) => [d, t]); torn(H, (t, d) => [W - d, t]);

  const url = cv.toDataURL('image/jpeg', 0.88);
  cache.set(key, url);
  return url;
}
