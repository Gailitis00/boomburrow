/** Draws a Battle: parallax, terrain, water, entities, fx, preview, debug and canvas HUD. */
import type { Battle } from '../game/battle';
import type { Character } from '../data/types';
import { Camera } from './camera';
import { Parallax } from './parallax';
import { TerrainView } from './terrainView';
import { MapGround } from './mapGround';
import { MapScene } from './mapScene';
import { drawHazard } from './hazards';
import { drawCharacter, roundRect } from './critters';
import { getItem } from '../data/items';
import { launchVelocity, simulateFlight } from '../physics/ballistics';
import { aimWorldAngle } from '../physics/character';
import { ROPE } from '../physics/ropeSettings';
import { RopeView } from './ropeView';
import type { Crate } from '../game/battle';
import { BattleAnimator } from '../anim/battleAnim';
import { drawDamageNumber } from '../anim/characterRig';
import { passiveValue } from '../game/factory';
import { PHYS } from '../physics/constants';
import { WeaponFx, drawPellet, insideBarrel } from './weaponFx';

export interface ViewState {
  debug: boolean;
  mouseWorld: { x: number; y: number } | null;
  fps: number;
  /** keyboard-driven airstrike target x (null when not targeting) */
  strikeX: number | null;
  /** hanging on the rope with the mouse in use: where the next hook would go (screen angle, up is positive) */
  nextHook: number | null;
}

const SERIF = "'Cinzel', 'Trajan Pro', Georgia, serif";
const SANS = "'Source Sans 3', 'Segoe UI', system-ui, sans-serif";

export class BattleRenderer {
  readonly cam: Camera;
  /** generated boss ground */
  private parallax: Parallax | null = null;
  private terrainView: TerrainView | null = null;
  /** hand-made maps */
  private scene: MapScene | null = null;
  private ground: MapGround | null = null;
  /** co-op resync: the ground was rebuilt from scratch, so repaint it */
  rebuildTerrain(): void {
    const b = this.b;
    if (b.map) this.ground = new MapGround(b.terrain, b.theme, b.map);
    else this.terrainView = new TerrainView(b.terrain, b.theme, b.setup.seed);
  }
  private time = 0;
  private anim: BattleAnimator;
  private rope = new RopeView();
  private weaponFx = new WeaponFx();

  constructor(private b: Battle) {
    this.cam = new Camera(b.width, b.height);
    if (b.map) this.scene = new MapScene(b.map, b.theme); else this.parallax = new Parallax(b.theme, b.setup.seed);
    this.rebuildTerrain();
    this.anim = new BattleAnimator(b.chars);
    const h = b.localHero();
    if (h) { this.cam.x = this.cam.tx = h.x; this.cam.y = this.cam.ty = h.y - 100; }
  }

  update(dt: number): void {
    this.time += dt;
    this.anim.update(this.b.chars, dt);
    this.rope.update(this.b.chars, dt);
    this.weaponFx.update(this.b.weaponEvents, this.b.chars, dt);
    for (const ev of this.b.terrainEvents) (this.ground ?? this.terrainView)!.apply(ev);
    this.b.terrainEvents.length = 0;
    // follow: projectile > current character
    const p = this.b.projectiles[0];
    const cur = this.b.current();
    const crate = this.b.crates.find((c) => !c.landed);
    this.cam.autoZoom = 1;
    if (p) this.cam.follow(p.x, Math.max(p.y, -100), false);
    else if (crate && this.b.phase === 'start') this.cam.follow(crate.x, Math.max(crate.y, 100), false);
    else if (cur && cur.alive) {
      const hanging = cur.rope?.state === 'attached', roping = hanging || (cur.releasedAt !== undefined && !cur.grounded);
      // look ahead of a fast swing and step back from it; also step back to see where a long hook would land
      const fast = roping ? Math.max(0, Math.min(1, (Math.hypot(cur.vx, cur.vy) - ROPE.fastSpeed * 0.5) / ROPE.fastSpeed)) : 0;
      const aiming = !cur.ai && this.b.canMove() && (hanging || this.b.weaponSpec(cur)?.kind === 'grapple');
      this.cam.autoZoom = 1 - (1 - ROPE.fastZoom) * Math.max(fast, roping ? 0.5 : aiming ? 0.35 : 0);
      this.cam.follow(cur.x + (roping ? cur.vx * 0.2 : 0), cur.y - 80 + (roping ? cur.vy * 0.2 : 0));
    }
    this.cam.update(dt);
  }

  draw(g: CanvasRenderingContext2D, view: ViewState): void {
    const b = this.b, cam = this.cam;
    // the caller scales to the screen's pixel density (2-3x on phones): build on that instead of resetting it
    const screen = g.getTransform();
    if (this.scene) this.scene.drawBehind(g, cam); else this.parallax!.draw(g, cam, this.time);
    const sx = b.shake ? (Math.random() - 0.5) * b.shake : 0;
    const sy = b.shake ? (Math.random() - 0.5) * b.shake : 0;
    cam.apply(g, sx, sy);

    this.drawClouds(g);
    if (this.ground) this.ground.draw(g);
    else { g.drawImage(this.terrainView!.backdrop, 0, 0); g.drawImage(this.terrainView!.canvas, 0, 0); }
    this.drawTelegraphs(g);
    for (const gr of b.graves) this.drawGrave(g, gr.x, gr.y);
    for (const h of b.hazards) drawHazard(g, h, this.time);
    for (const cr of b.crates) this.drawCrate(g, cr);
    for (const f of b.flags) this.drawFlag(g, f);
    this.rope.drawBehind(g, b.chars);
    const cur = b.current();
    // whose turn it is goes on top, so a weapon in use never hides behind someone standing close
    for (const c of b.chars) if (c.alive && c !== cur) this.drawChar(g, c, false);
    if (cur?.alive) this.drawChar(g, cur, true);
    this.anim.drawEffects(g);
    this.rope.drawFront(g);
    this.drawFires(g);
    this.drawProjectiles(g);
    this.drawParticles(g);
    this.weaponFx.drawImpacts(g);
    this.drawBolts(g);
    if (this.scene) this.scene.drawLiquid(g, b.waterLevel, this.time); else this.drawWater(g);
    if (cur && cur.alive) this.drawAim(g, cur, view);
    for (const c of b.chars) if (c.alive) this.drawBars(g, c, c === cur);
    this.drawFloaters(g);
    if (view.debug) this.drawDebug(g, view);

    g.setTransform(screen);
    this.drawHud(g, view);
  }

  // ------------------------------------------------------------------ world
  private drawClouds(g: CanvasRenderingContext2D) {
    for (const cl of this.b.clouds) {
      const gr = g.createRadialGradient(cl.x, cl.y, 4, cl.x, cl.y, cl.r);
      // thins out over its last round so you can see it is about to end
      gr.addColorStop(0, `rgba(150,255,80,${cl.turns <= 1 ? 0.22 : 0.5})`);
      gr.addColorStop(1, 'rgba(120,220,60,0)');
      g.fillStyle = gr;
      for (let i = 0; i < 3; i++) {
        g.beginPath();
        g.arc(cl.x + Math.sin(this.time * 1.3 + i * 2) * 10, cl.y + Math.cos(this.time + i) * 6, cl.r * (0.8 + i * 0.1), 0, Math.PI * 2);
        g.fill();
      }
    }
  }

  private drawTelegraphs(g: CanvasRenderingContext2D) {
    for (const t of this.b.telegraphs) {
      const pulse = 0.5 + Math.sin(this.time * 8) * 0.3;
      g.fillStyle = `rgba(255,60,40,${0.12 + pulse * 0.1})`;
      g.fillRect(t.x - t.radius, -400, t.radius * 2, this.b.waterLevel + 400);
      g.strokeStyle = `rgba(255,80,40,${pulse})`;
      g.setLineDash([12, 8]); g.lineWidth = 3;
      g.strokeRect(t.x - t.radius, -400, t.radius * 2, this.b.waterLevel + 400);
      g.setLineDash([]);
      g.fillStyle = '#ff5a3a'; g.font = 'bold 22px system-ui'; g.textAlign = 'center';
      g.fillText('⚠ DANGER ZONE ⚠', t.x, 60);
    }
  }

  private drawGrave(g: CanvasRenderingContext2D, x: number, y: number) {
    g.fillStyle = '#c8c8c0'; g.strokeStyle = '#555'; g.lineWidth = 2;
    roundRect(g, x - 9, y - 24, 18, 24, 8); g.fill(); g.stroke();
    g.fillStyle = '#555'; g.fillRect(x - 1, y - 20, 2, 10); g.fillRect(x - 5, y - 16, 10, 2);
  }

  private drawChar(g: CanvasRenderingContext2D, c: Character, active: boolean) {
    if (c.totem) { this.drawTotem(g, c); return; }
    // shadow
    if (c.rope?.state !== 'attached') { g.fillStyle = 'rgba(0,0,0,0.18)'; g.beginPath(); g.ellipse(c.x, c.y + 1, c.look.size * 0.9, 3, 0, 0, Math.PI * 2); g.fill(); }
    if (active && c.rope?.state !== 'attached') {
      g.fillStyle = c.team === 'player' ? '#5aff7a' : '#ff5a5a';
      const by = c.y - c.look.size * 2 - 52 + Math.sin(this.time * 5) * 3;
      g.beginPath(); g.moveTo(c.x - 7, by); g.lineTo(c.x + 7, by); g.lineTo(c.x, by + 9); g.closePath(); g.fill();
    }
    // jetpack flame
    if (active && c.jetFuel > 0 && !c.grounded) {
      g.fillStyle = '#ffb030';
      g.beginPath(); g.moveTo(c.x - c.facing * 10 - 4, c.y - 8); g.lineTo(c.x - c.facing * 10, c.y + 10 + Math.random() * 8); g.lineTo(c.x - c.facing * 10 + 4, c.y - 8); g.fill();
    }
    drawCharacter(g, c, this.time, active, this.rope.pose(c, this.anim.pose(c)), this.weaponFx);
    const sh = c.statuses.find((s) => s.id === 'shield');
    if (sh) {
      g.strokeStyle = 'rgba(110,184,255,0.9)'; g.fillStyle = 'rgba(110,184,255,0.18)'; g.lineWidth = 2;
      g.beginPath(); g.arc(c.x, c.y - c.look.size, c.look.size * 1.7, 0, Math.PI * 2); g.fill(); g.stroke();
    }
    if (c.statuses.some((s) => s.id === 'armored')) {
      g.strokeStyle = 'rgba(200,210,220,0.9)'; g.lineWidth = 4; g.setLineDash([6, 4]);
      g.beginPath(); g.arc(c.x, c.y - c.look.size, c.look.size * 1.5, 0, Math.PI * 2); g.stroke(); g.setLineDash([]);
    }
  }

  /** Old Moss's ward totem: a carved wooden pole with stacked faces, wings and glowing eyes. */
  private drawTotem(g: CanvasRenderingContext2D, c: Character) {
    const x = c.x, y = c.y, t = this.time;
    const glow = 0.55 + Math.sin(t * 3 + c.x) * 0.25;
    g.save();
    // ward link to the boss
    const boss = this.b.boss ? this.b.char(this.b.boss.charId) : undefined;
    if (boss?.alive) {
      g.strokeStyle = `rgba(150,255,200,${0.25 + glow * 0.25})`; g.lineWidth = 2; g.setLineDash([8, 6]);
      g.beginPath(); g.moveTo(x, y - 52); g.lineTo(boss.x, boss.y - boss.look.size); g.stroke(); g.setLineDash([]);
    }
    // shadow and base stones
    g.fillStyle = 'rgba(0,0,0,0.25)'; g.beginPath(); g.ellipse(x, y + 1, 16, 4, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#6a6458'; g.beginPath(); g.ellipse(x - 7, y - 2, 7, 4, 0, 0, Math.PI * 2); g.ellipse(x + 8, y - 2, 6, 3.5, 0, 0, Math.PI * 2); g.fill();
    // three carved blocks, bottom to top
    const blocks: [number, number, string, string][] = [[y - 18, 13, '#7a4e2c', '#5a361c'], [y - 34, 12, '#8a5a32', '#62401f'], [y - 49, 11, '#94653a', '#6a4624']];
    for (const [cy, hw, light, dark] of blocks) {
      const grd = g.createLinearGradient(x - hw, 0, x + hw, 0);
      grd.addColorStop(0, dark); grd.addColorStop(0.45, light); grd.addColorStop(1, dark);
      g.fillStyle = grd; g.strokeStyle = '#2a1a0c'; g.lineWidth = 1.5;
      g.beginPath(); g.roundRect(x - hw, cy - 8, hw * 2, 16, 3); g.fill(); g.stroke();
      // eyes
      g.fillStyle = '#1c120a'; g.fillRect(x - hw + 3, cy - 4, 6, 4); g.fillRect(x + hw - 9, cy - 4, 6, 4);
      g.fillStyle = `rgba(140,255,190,${glow})`; g.fillRect(x - hw + 4.5, cy - 3, 3, 2); g.fillRect(x + hw - 7.5, cy - 3, 3, 2);
      // mouth
      g.strokeStyle = '#1c120a'; g.lineWidth = 1.6;
      g.beginPath(); g.moveTo(x - 5, cy + 4); g.lineTo(x - 2, cy + 2); g.lineTo(x + 2, cy + 2); g.lineTo(x + 5, cy + 4); g.stroke();
    }
    // wings on the top block
    g.fillStyle = '#4a7a4a'; g.strokeStyle = '#1e3a1e'; g.lineWidth = 1.2;
    for (const d of [-1, 1]) {
      g.beginPath(); g.moveTo(x + d * 10, y - 54); g.quadraticCurveTo(x + d * 26, y - 62, x + d * 28, y - 48); g.lineTo(x + d * 20, y - 50); g.lineTo(x + d * 22, y - 44); g.lineTo(x + d * 11, y - 46); g.closePath(); g.fill(); g.stroke();
    }
    // feather crest and glowing rune
    g.fillStyle = '#c8a040'; g.beginPath(); g.moveTo(x, y - 70); g.lineTo(x - 5, y - 57); g.lineTo(x + 5, y - 57); g.closePath(); g.fill();
    g.fillStyle = '#5aa86a'; g.beginPath(); g.moveTo(x - 7, y - 66); g.lineTo(x - 6, y - 57); g.lineTo(x - 2, y - 57); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(x + 7, y - 66); g.lineTo(x + 6, y - 57); g.lineTo(x + 2, y - 57); g.closePath(); g.fill();
    g.shadowColor = 'rgba(120,255,180,0.9)'; g.shadowBlur = 10 * glow;
    g.strokeStyle = `rgba(150,255,200,${glow})`; g.lineWidth = 1.6;
    g.beginPath(); g.moveTo(x - 3, y - 22); g.lineTo(x, y - 27); g.lineTo(x + 3, y - 22); g.moveTo(x, y - 27); g.lineTo(x, y - 14); g.stroke();
    g.restore();
  }

  private drawBars(g: CanvasRenderingContext2D, c: Character, active: boolean) {
    if (c.totem) return; // totems have no health bar
    // under the feet while hanging, so the hands on the rope stay in view
    const y = c.rope?.state === 'attached' ? c.y + 32 : c.y - c.look.size * 2 - (c.look.mask ? 30 : 24);
    const col = c.team === 'player' ? '#7fc8ff' : '#ff8a7a';
    g.textAlign = 'center';
    g.font = `600 12px ${SANS}`;
    g.lineWidth = 3; g.strokeStyle = 'rgba(0,0,0,0.7)';
    g.strokeText(c.name, c.x, y - 12); g.fillStyle = col; g.fillText(c.name, c.x, y - 12);
    const w = Math.max(40, c.look.size * 3), h = 5;
    const frac = Math.max(0, c.hp / c.stats.maxHp);
    g.fillStyle = 'rgba(10,8,6,0.75)'; g.fillRect(c.x - w / 2 - 1, y - 7, w + 2, h + 2);
    g.fillStyle = c.team === 'player' ? '#3fa0e8' : '#d8483a';
    g.fillRect(c.x - w / 2, y - 6, w * frac, h);
    g.font = `700 13px ${SANS}`;
    g.strokeText(String(Math.max(0, Math.ceil(c.hp))), c.x, y + 12); g.fillStyle = '#f2ead8'; g.fillText(String(Math.max(0, Math.ceil(c.hp))), c.x, y + 12);
    let px = c.x - (c.statuses.length - 1) * 7;
    for (const s of c.statuses) {
      g.fillStyle = { poison: '#8fd13a', frozen: '#aae6ff', shield: '#6fb0ff', armored: '#c0c8d0', burning: '#ff8a3a' }[s.id];
      g.beginPath(); g.arc(px, y + 20, 4, 0, Math.PI * 2); g.fill(); g.strokeStyle = '#111'; g.lineWidth = 1; g.stroke();
      px += 14;
    }
    void active;
  }

  private drawCrate(g: CanvasRenderingContext2D, cr: Crate) {
    const x = cr.x, y = cr.y;
    if (cr.chute) {
      g.strokeStyle = 'rgba(40,30,20,0.8)'; g.lineWidth = 1;
      for (const dx of [-26, -10, 10, 26]) { g.beginPath(); g.moveTo(x + dx, y - 62); g.lineTo(x + dx * 0.3, y - 22); g.stroke(); }
      const pg = g.createLinearGradient(x - 34, 0, x + 34, 0);
      pg.addColorStop(0, '#9a3a2a'); pg.addColorStop(0.5, '#e8d8b8'); pg.addColorStop(1, '#9a3a2a');
      g.fillStyle = pg;
      g.beginPath(); g.moveTo(x - 34, y - 60); g.quadraticCurveTo(x, y - 100, x + 34, y - 60); g.quadraticCurveTo(x, y - 70, x - 34, y - 60); g.fill();
    }
    const w = 24, h = 22;
    const wg = g.createLinearGradient(0, y - h, 0, y);
    wg.addColorStop(0, '#b8844a'); wg.addColorStop(1, '#6a4422');
    g.fillStyle = wg; g.fillRect(x - w / 2, y - h, w, h);
    g.strokeStyle = '#3a2410'; g.lineWidth = 1.5; g.strokeRect(x - w / 2, y - h, w, h);
    g.beginPath(); g.moveTo(x - w / 2, y - h); g.lineTo(x + w / 2, y); g.moveTo(x + w / 2, y - h); g.lineTo(x - w / 2, y); g.stroke();
    g.fillStyle = '#9aa0a8';
    for (const [dx, dy] of [[-w / 2, -h], [w / 2 - 4, -h], [-w / 2, -4], [w / 2 - 4, -4]]) g.fillRect(x + dx, y + dy, 4, 4);
    g.fillStyle = '#e8c060'; g.font = `700 9px ${SANS}`; g.textAlign = 'center'; g.fillText('SUPPLY', x, y - h - 4);
  }

  /** Molotov flames on the ground, and characters who are on fire. */
  private drawFires(g: CanvasRenderingContext2D) {
    const t = this.time;
    for (const f of this.b.fires) {
      const life = Math.min(1, f.t / 1.2);
      const glow = g.createRadialGradient(f.x, f.y - 6, 2, f.x, f.y - 6, f.r * 1.6);
      glow.addColorStop(0, `rgba(255,170,60,${0.45 * life})`); glow.addColorStop(1, 'rgba(255,90,20,0)');
      g.fillStyle = glow; g.beginPath(); g.arc(f.x, f.y - 6, f.r * 1.6, 0, Math.PI * 2); g.fill();
      for (let i = 0; i < 5; i++) {
        const fx = f.x + (i - 2) * f.r * 0.38;
        const hgt = (14 + Math.sin(t * 11 + i * 1.7 + f.x) * 5) * life;
        const gr = g.createLinearGradient(0, f.y, 0, f.y - hgt);
        gr.addColorStop(0, `rgba(255,90,20,${0.9 * life})`); gr.addColorStop(0.6, `rgba(255,190,60,${0.8 * life})`); gr.addColorStop(1, 'rgba(255,240,180,0)');
        g.fillStyle = gr; g.beginPath(); g.moveTo(fx - 5, f.y); g.quadraticCurveTo(fx - 4, f.y - hgt * 0.6, fx + Math.sin(t * 9 + i) * 2, f.y - hgt); g.quadraticCurveTo(fx + 4, f.y - hgt * 0.6, fx + 5, f.y); g.closePath(); g.fill();
      }
    }
    for (const c of this.b.chars) {
      if (!c.alive || !c.burnT) continue;
      for (let i = 0; i < 3; i++) {
        const fx = c.x + (i - 1) * c.look.size * 0.5, base = c.y - c.look.size * 0.6;
        const hgt = c.look.size * (0.9 + Math.sin(t * 12 + i * 2) * 0.25);
        const gr = g.createLinearGradient(0, base, 0, base - hgt); gr.addColorStop(0, 'rgba(255,100,20,0.8)'); gr.addColorStop(1, 'rgba(255,230,120,0)');
        g.fillStyle = gr; g.beginPath(); g.moveTo(fx - 5, base); g.quadraticCurveTo(fx, base - hgt * 1.2, fx + 5, base); g.closePath(); g.fill();
      }
    }
  }

  private drawProjectiles(g: CanvasRenderingContext2D) {
    for (const p of this.b.projectiles) {
      const it = getItem(p.weaponId);
      const col = it?.color ?? '#333';
      if (p.spec.kind === 'pellets') {
        const size = this.b.char(p.ownerId)?.look.size ?? 15;
        if (insideBarrel(p.weaponId, size, p.travelled ?? 0)) continue;
        g.save(); g.translate(p.x, p.y); g.rotate(Math.atan2(p.vy, p.vx)); drawPellet(g, p.weaponId, (p.spec.count ?? 5) > 7); g.restore();
        continue;
      }
      if (p.trail.length > 1 && p.spec.kind !== 'grenade' && p.spec.kind !== 'dynamite') {
        g.strokeStyle = p.spec.kind === 'bullet' ? 'rgba(255,240,180,0.8)' : 'rgba(255,255,255,0.5)';
        g.lineWidth = p.spec.kind === 'bullet' ? 2 : 4;
        g.beginPath(); g.moveTo(p.trail[0].x, p.trail[0].y);
        for (const t of p.trail) g.lineTo(t.x, t.y);
        g.stroke();
      }
      g.save();
      g.translate(p.x, p.y);
      g.rotate(Math.atan2(p.vy, p.vx));
      g.strokeStyle = '#2a1a12'; g.lineWidth = 1.5;
      switch (p.spec.kind) {
        case 'rocket': case 'homing':
          g.fillStyle = col; roundRect(g, -10, -4, 20, 8, 3); g.fill(); g.stroke();
          g.fillStyle = '#ffb030'; g.beginPath(); g.moveTo(-10, -3); g.lineTo(-18 - Math.random() * 6, 0); g.lineTo(-10, 3); g.fill();
          break;
        case 'bullet':
          g.fillStyle = '#ffe9a0'; g.fillRect(-4, -1.5, 8, 3);
          break;
        case 'dynamite': {
          g.rotate(-Math.atan2(p.vy, p.vx));
          for (const dx of [-5, 0, 5]) {
            const gr = g.createLinearGradient(dx - 3, 0, dx + 3, 0); gr.addColorStop(0, '#ff6a5a'); gr.addColorStop(0.5, '#c8302a'); gr.addColorStop(1, '#6a1410');
            g.fillStyle = gr; roundRect(g, dx - 3, -16, 6, 16, 2); g.fill(); g.stroke();
          }
          g.fillStyle = '#3a2a1a'; g.fillRect(-8, -11, 16, 3);
          g.strokeStyle = '#3a2a1a'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(0, -16); g.quadraticCurveTo(4, -22, 2, -26); g.stroke();
          const fl = 0.6 + Math.random() * 0.4;
          g.fillStyle = `rgba(255,${180 + Math.random() * 60},60,${fl})`; g.beginPath(); g.arc(2, -27, 3 + Math.random() * 2, 0, Math.PI * 2); g.fill();
          break;
        }
        case 'molotov': {
          g.fillStyle = 'rgba(120,180,90,0.85)'; roundRect(g, -7, -4, 11, 8, 3); g.fill(); g.stroke();
          g.fillStyle = '#c8a030'; g.fillRect(-6, -1, 8, 4);
          g.fillStyle = '#6a8a5a'; g.fillRect(4, -2, 5, 4);
          g.fillStyle = '#e8dcc0'; g.fillRect(8, -1.5, 4, 3);
          g.fillStyle = `rgba(255,${150 + Math.random() * 80},40,0.9)`; g.beginPath(); g.arc(13, 0, 3 + Math.random() * 2, 0, Math.PI * 2); g.fill();
          break;
        }
        default:
          g.fillStyle = col; g.beginPath(); g.arc(0, 0, p.isSub ? 4 : 6, 0, Math.PI * 2); g.fill(); g.stroke();
      }
      g.restore();
      if (p.spec.kind === 'grenade' || p.spec.kind === 'dynamite') {
        const big = p.spec.kind === 'dynamite';
        g.fillStyle = big ? '#ffdc7a' : '#fff'; g.font = `bold ${big ? 18 : 12}px system-ui`; g.textAlign = 'center';
        g.strokeStyle = 'rgba(0,0,0,0.6)'; g.lineWidth = 3;
        const txt = String(Math.ceil(Math.max(0, p.fuse)));
        if (big) g.strokeText(txt, p.x, p.y - 40);
        g.fillText(txt, p.x, p.y - (big ? 40 : 12));
      }
    }
  }

  private drawParticles(g: CanvasRenderingContext2D) {
    for (const p of this.b.particles) {
      const a = 1 - p.life / p.max;
      g.globalAlpha = Math.max(0, p.kind === 'smoke' ? a * 0.5 : a);
      g.fillStyle = p.color;
      if (p.kind === 'debris') g.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
      else { g.beginPath(); g.arc(p.x, p.y, p.kind === 'smoke' ? p.size * (1 + p.life) : p.size, 0, Math.PI * 2); g.fill(); }
    }
    g.globalAlpha = 1;
  }

  private drawBolts(g: CanvasRenderingContext2D) {
    g.strokeStyle = '#fff36a'; g.lineWidth = 3; g.shadowColor = '#fff36a'; g.shadowBlur = 12;
    for (const b of this.b.bolts) {
      g.beginPath(); g.moveTo(b.x0, b.y0);
      for (let i = 1; i < 8; i++) {
        const t = i / 8;
        g.lineTo(b.x0 + (b.x1 - b.x0) * t + (Math.random() - 0.5) * 18, b.y0 + (b.y1 - b.y0) * t + (Math.random() - 0.5) * 18);
      }
      g.lineTo(b.x1, b.y1); g.stroke();
    }
    g.shadowBlur = 0;
  }

  private drawWater(g: CanvasRenderingContext2D) {
    const b = this.b;
    const y0 = b.waterLevel;
    const wg = g.createLinearGradient(0, y0 - 10, 0, y0 + 300);
    wg.addColorStop(0, b.theme.water); wg.addColorStop(1, '#0a1620');
    g.fillStyle = wg;
    g.globalAlpha = 0.9;
    g.beginPath();
    g.moveTo(-2000, y0 + 400);
    for (let x = -2000; x <= b.width + 2000; x += 20) g.lineTo(x, y0 + Math.sin(x / 60 + this.time * 2) * 5);
    g.lineTo(b.width + 2000, y0 + 400);
    g.closePath(); g.fill();
    g.globalAlpha = 1;
    g.strokeStyle = 'rgba(220,240,255,0.55)'; g.lineWidth = 2;
    g.beginPath();
    for (let x = -2000; x <= b.width + 2000; x += 20) g.lineTo(x, y0 + Math.sin(x / 60 + this.time * 2) * 5);
    g.stroke();
  }

  private drawFloaters(g: CanvasRenderingContext2D) {
    g.textAlign = 'center';
    for (const f of this.b.floaters) {
      if (/^(CRIT )?-\d+$/.test(f.text)) {
        // damage bounces up instead of drifting; the battle has already moved it 28 px a second
        g.save(); g.translate(f.x, f.y + 28 * f.t); g.lineJoin = 'round'; g.strokeStyle = '#2a1a2e';
        drawDamageNumber(g, f.text, f.t, 1.3, f.big ? 28 : 22, f.color);
        g.restore(); continue;
      }
      g.globalAlpha = Math.max(0, 1 - f.t / 1.6);
      g.font = `700 ${f.big ? 24 : 18}px ${SANS}`;
      g.lineWidth = 4; g.strokeStyle = 'rgba(0,0,0,0.7)';
      g.strokeText(f.text, f.x, f.y); g.fillStyle = f.color; g.fillText(f.text, f.x, f.y);
    }
    g.globalAlpha = 1;
  }

  /** Aim reticle + trajectory preview for the active human player. */
  private drawAim(g: CanvasRenderingContext2D, c: Character, view: ViewState) {
    const b = this.b;
    if (c.ai) return;
    const it = getItem(c.weaponId);
    const spec = it?.weapon;
    if (!spec) return;
    if (c.rope) {
      if (c.rope.state === 'attached' && b.canMove() && view.nextHook !== null && b.hooksLeft() > 0) this.rope.drawAim(g, b.terrain, c, view.nextHook, this.time, true);
      return;
    }
    if (spec.kind === 'grapple') {
      if (b.canMove() && b.hooksLeft() > 0) this.rope.drawAim(g, b.terrain, c, aimWorldAngle(c), this.time);
      return;
    }
    if (b.phase !== 'aim') return;
    const cy = c.y - c.look.size;
    if (spec.targeted) {
      if (view.strikeX !== null) {
        const m = { x: view.strikeX, y: 120 };
        g.strokeStyle = '#ff4a4a'; g.lineWidth = 2;
        g.beginPath(); g.arc(m.x, m.y, 18, 0, Math.PI * 2); g.moveTo(m.x - 26, m.y); g.lineTo(m.x + 26, m.y); g.moveTo(m.x, m.y - 26); g.lineTo(m.x, m.y + 26); g.stroke();
        g.fillStyle = 'rgba(255,60,60,0.12)'; g.fillRect(m.x - 75, -400, 150, this.b.waterLevel + 400);
        g.fillStyle = '#ffd0c0'; g.font = `600 13px ${SANS}`; g.textAlign = 'center';
        g.fillText('A/D or ←/→ to move target · Space to call the strike', m.x, m.y - 30);
      }
      return;
    }
    // no crosshair for weapons that aren't aimed
    if (['jetpack', 'heal', 'shield', 'bunker', 'dynamite', 'hammer'].includes(spec.kind)) return;
    const a = aimWorldAngle(c);
    // crosshair
    const r = c.look.size + 60;
    g.strokeStyle = '#ffffff'; g.lineWidth = 2;
    g.beginPath(); g.arc(c.x + Math.cos(a) * r, cy - Math.sin(a) * r, 9, 0, Math.PI * 2); g.stroke();
    g.fillStyle = '#ff4a4a'; g.beginPath(); g.arc(c.x + Math.cos(a) * r, cy - Math.sin(a) * r, 3, 0, Math.PI * 2); g.fill();
    if (spec.kind === 'melee' || spec.kind === 'hammer' || spec.kind === 'dynamite' || spec.kind === 'drill') return;
    // preview: same simulateFlight the engine/AI use
    const power = spec.fixedPower ? 1 : Math.max(c.power, b.charging ? c.power : 0.55);
    const d = c.look.size + 8;
    const mx = c.x + Math.cos(a) * d, my = cy - Math.sin(a) * d;
    const v = launchVelocity(a, power, spec.speed);
    const sim = simulateFlight({ x: mx, y: my, vx: v.vx, vy: v.vy }, {
      env: { wind: b.wind, windFactor: spec.windFactor, gravityFactor: spec.gravityFactor },
      isSolid: b.isSolid, bounds: b.bounds(), sampleEvery: 3, piercing: spec.piercing,
      maxTime: spec.kind === 'pellets' ? 0.4 : view.debug || passiveValue(c, 'aim_assist') > 0 ? PHYS.MAX_FLIGHT : 0.65,
    });
    g.fillStyle = 'rgba(255,255,255,0.85)';
    sim.points.forEach((p, i) => {
      if (i % 2) return;
      const s = Math.max(1.5, 3.5 - (i / sim.points.length) * 2);
      g.beginPath(); g.arc(p.x, p.y, s, 0, Math.PI * 2); g.fill();
    });
  }

  private drawDebug(g: CanvasRenderingContext2D, view: ViewState) {
    const b = this.b;
    // hitboxes
    g.lineWidth = 1;
    for (const c of b.chars) {
      if (!c.alive) continue;
      g.strokeStyle = c.grounded ? '#00ff88' : '#ffcc00';
      g.beginPath(); g.arc(c.x, c.y - c.look.size, c.look.size, 0, Math.PI * 2); g.stroke();
      g.fillStyle = '#ff00ff'; g.fillRect(c.x - 1.5, c.y - 1.5, 3, 3);
    }
    for (const p of b.projectiles) { g.strokeStyle = '#ff00ff'; g.beginPath(); g.arc(p.x, p.y, p.radius, 0, Math.PI * 2); g.stroke(); }
    // AI predicted trajectory
    const d = b.aiDebug;
    if (d.points.length) {
      g.fillStyle = '#00e5ff';
      for (const p of d.points) { g.beginPath(); g.arc(p.x, p.y, 2.5, 0, Math.PI * 2); g.fill(); }
      if (d.impact) { g.strokeStyle = '#00e5ff'; g.lineWidth = 2; g.beginPath(); g.arc(d.impact.x, d.impact.y, 10, 0, Math.PI * 2); g.stroke(); }
      if (d.target) { g.strokeStyle = '#ff3355'; g.beginPath(); g.moveTo(d.target.x - 12, d.target.y - 12); g.lineTo(d.target.x + 12, d.target.y + 12); g.moveTo(d.target.x + 12, d.target.y - 12); g.lineTo(d.target.x - 12, d.target.y + 12); g.stroke(); }
    }
    if (view.mouseWorld) {
      g.fillStyle = '#fff'; g.font = '12px monospace'; g.textAlign = 'left';
      g.fillText(`${view.mouseWorld.x | 0},${view.mouseWorld.y | 0} solid=${b.isSolid(view.mouseWorld.x, view.mouseWorld.y) ? 1 : 0}`, view.mouseWorld.x + 10, view.mouseWorld.y - 10);
    }
  }

  // ------------------------------------------------------------------ HUD
  private drawHud(g: CanvasRenderingContext2D, view: ViewState) {
    const b = this.b, W = this.cam.viewW;
    // timer
    const cx = W / 2, cy = 40;
    const cur = b.current();
    const tcol = cur?.team === 'player' ? '#1f5f9a' : '#8a2a22';
    g.fillStyle = 'rgba(14,10,8,0.62)'; roundRect(g, cx - 170, 14, 340, 52, 8); g.fill(); g.strokeStyle = 'rgba(200,160,90,0.7)'; g.lineWidth = 1.5; g.stroke();
    g.fillStyle = tcol; g.beginPath(); g.arc(cx, cy, 26, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#c8a060'; g.lineWidth = 2; g.stroke();
    const shown = b.phase === 'aim' ? b.timer : b.phase === 'retreat' ? b.timer : 0;
    const frac = b.phase === 'aim' ? b.timer / PHYS.TURN_TIME : b.phase === 'retreat' ? b.timer / PHYS.RETREAT_TIME : 0;
    g.strokeStyle = '#e8c060'; g.lineWidth = 4;
    g.beginPath(); g.arc(cx, cy, 31, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0, frac)); g.stroke();
    g.fillStyle = '#fff'; g.font = `700 22px ${SERIF}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(shown > 0 ? String(Math.ceil(shown)) : '…', cx, cy + 1);
    g.textBaseline = 'alphabetic';
    // wind
    this.drawWind(g, cx + 44, cy, b.wind);
    g.fillStyle = '#fff'; g.font = `600 12px ${SANS}`; g.textAlign = 'right';
    g.fillText(cur ? (cur.id === b.localHero()?.id ? 'YOUR TURN' : `${cur.name}'s turn`) : '', cx - 44, cy + 4);
    // team panels
    this.teamPanel(g, 12, 12, b.alive('player').concat(b.chars.filter((c) => c.team === 'player' && !c.alive)), 'left');
    this.teamPanel(g, W - 12, 12, b.chars.filter((c) => c.team === 'enemy' && !c.totem && (c.alive || c.ai?.bossId)), 'right');
    // boss bar
    if (b.boss) this.bossBar(g);
    // banner
    if (b.banner) {
      g.globalAlpha = Math.min(1, b.banner.t * 2);
      g.font = `700 30px ${SERIF}`; g.textAlign = 'center';
      g.lineWidth = 6; g.strokeStyle = 'rgba(0,0,0,0.6)';
      g.strokeText(b.banner.text, W / 2, 128); g.fillStyle = b.banner.color; g.fillText(b.banner.text, W / 2, 128);
      g.globalAlpha = 1;
    }
    // power bar
    if (cur && !cur.ai && b.phase === 'aim') {
      const spec = getItem(cur.weaponId)?.weapon;
      if (spec && !spec.fixedPower && !spec.targeted && !['jetpack', 'heal', 'shield', 'bunker', 'drill', 'dynamite'].includes(spec.kind)) {
        const pw = 260, px = W / 2 - pw / 2, py = this.cam.viewH - 128;
        g.fillStyle = 'rgba(0,0,0,0.35)'; roundRect(g, px - 4, py - 4, pw + 8, 20, 10); g.fill();
        const gr = g.createLinearGradient(px, 0, px + pw, 0);
        gr.addColorStop(0, '#5aff7a'); gr.addColorStop(0.6, '#ffd24a'); gr.addColorStop(1, '#ff4a4a');
        g.fillStyle = gr; roundRect(g, px, py, Math.max(6, pw * cur.power), 12, 6); g.fill();
        g.fillStyle = '#fff'; g.font = 'bold 11px system-ui'; g.textAlign = 'center';
        g.fillText(b.charging ? `POWER ${Math.round(cur.power * 100)}%` : 'Hold SPACE to charge, release to fire', W / 2, py - 8);
      }
      if (cur.jetFuel > 0 && !cur.rope) {
        g.fillStyle = '#ffd24a'; g.font = 'bold 13px system-ui'; g.textAlign = 'center';
        g.fillText(`JETPACK ${cur.jetFuel.toFixed(1)}s: hold W/↑ to fly, A/D to steer`, W / 2, this.cam.viewH - 150);
      }
    }
    if (cur && !cur.ai && b.canMove()) this.drawHooks(g, cur);
    if (view.debug) {
      g.fillStyle = 'rgba(0,0,0,0.6)'; g.fillRect(8, this.cam.viewH - 210, 330, 90);
      g.fillStyle = '#0f8'; g.font = '12px monospace'; g.textAlign = 'left';
      const lines = [
        `DEBUG  fps ${view.fps.toFixed(0)}  phase ${b.phase}  turn ${b.turnNo}`,
        `wind ${b.wind.toFixed(2)}  dt ${PHYS.DT.toFixed(4)}  proj ${b.projectiles.length}  parts ${b.particles.length}`,
        `AI pick: ${b.ai.chosen?.note ?? '-'} (${b.ai.chosen?.score.toFixed(1) ?? ''})`,
        `cyan = AI predicted path, X = AI target`,
        `green/yellow ring = grounded/airborne hitbox`,
      ];
      lines.forEach((l, i) => g.fillText(l, 16, this.cam.viewH - 192 + i * 16));
    }
  }

  /** Hooks left this turn, and what the fire button does while hanging. */
  private drawHooks(g: CanvasRenderingContext2D, c: Character) {
    const b = this.b;
    if (!c.rope && b.weaponSpec(c)?.kind !== 'grapple') return;
    const total = ROPE.hooksPerTurn, left = b.hooksLeft(), y = this.cam.viewH - 122, step = Math.min(26, 260 / total), x0 = this.cam.viewW / 2 - ((total - 1) * step) / 2;
    g.save(); g.lineCap = 'round'; g.lineJoin = 'round';
    for (let i = 0; i < total; i++) {
      const hook = () => { g.beginPath(); g.moveTo(0, -9); g.lineTo(0, 6); g.moveTo(-7, 0); g.quadraticCurveTo(-6, 7, 0, 7); g.quadraticCurveTo(6, 7, 7, 0); g.stroke(); };
      g.save(); g.translate(x0 + i * step, y); g.globalAlpha = i < left ? 1 : 0.35;
      g.strokeStyle = '#2a1a2e'; g.lineWidth = 7; hook(); g.strokeStyle = i < left ? '#ffd86a' : '#8d97a8'; g.lineWidth = 3; hook();
      g.restore();
    }
    g.font = 'bold 13px system-ui'; g.textAlign = 'center'; g.lineWidth = 4; g.strokeStyle = 'rgba(20,12,22,0.75)'; g.fillStyle = '#fff';
    const text = c.rope?.state === 'attached' ? (b.canDrop(c) && b.canAim() ? 'Fire drops it · Jump lets go' : 'Fire or Jump lets go') : left ? 'Hooks this turn' : 'No hooks left this turn';
    g.strokeText(text, this.cam.viewW / 2, y - 20); g.fillText(text, this.cam.viewW / 2, y - 20);
    g.restore();
  }

  /** Practice level: a place to reach. */
  private drawFlag(g: CanvasRenderingContext2D, f: Battle['flags'][number]) {
    const w = Math.sin(this.time * 4 + f.x) * 3;
    g.save(); g.translate(f.x, f.y); g.lineJoin = 'round'; g.lineCap = 'round'; g.strokeStyle = '#2a1a2e';
    g.lineWidth = 8; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -58); g.stroke();
    g.strokeStyle = '#c98f55'; g.lineWidth = 3.6; g.stroke();
    g.beginPath(); g.moveTo(2, -58); g.quadraticCurveTo(18, -64 + w, 36, -52 + w); g.lineTo(30, -42 + w); g.lineTo(36, -31 + w); g.quadraticCurveTo(18, -40 + w, 2, -34); g.closePath();
    g.fillStyle = f.done ? '#5fc96a' : '#ff7a4a'; g.strokeStyle = '#2a1a2e'; g.lineWidth = 3.5; g.fill(); g.stroke();
    g.restore();
  }

  private drawWind(g: CanvasRenderingContext2D, x: number, y: number, wind: number) {
    const w = 110;
    g.fillStyle = 'rgba(255,255,255,0.3)'; roundRect(g, x, y - 7, w, 14, 7); g.fill();
    const n = Math.round(Math.abs(wind) * 5);
    g.fillStyle = '#ffffff';
    for (let i = 0; i < n; i++) {
      const ax = x + w / 2 + Math.sign(wind) * (8 + i * 10);
      g.beginPath(); g.moveTo(ax - Math.sign(wind) * 4, y - 5); g.lineTo(ax + Math.sign(wind) * 4, y); g.lineTo(ax - Math.sign(wind) * 4, y + 5); g.closePath(); g.fill();
    }
    g.fillStyle = '#fff'; g.font = 'bold 10px system-ui'; g.textAlign = 'center';
    g.fillText(`WIND ${wind > 0 ? '→' : wind < 0 ? '←' : ''} ${Math.abs(Math.round(wind * 10))}`, x + w / 2, y + 22);
  }

  private teamPanel(g: CanvasRenderingContext2D, x: number, y: number, list: Character[], side: 'left' | 'right') {
    const W = 220;
    list.slice(0, 4).forEach((c, i) => {
      const px = side === 'left' ? x : x - W, py = y + i * 34;
      g.fillStyle = 'rgba(14,10,8,0.65)'; roundRect(g, px, py, W, 28, 4); g.fill();
      g.strokeStyle = 'rgba(200,160,90,0.6)'; g.lineWidth = 1; g.stroke();
      const frac = Math.max(0, c.hp / c.stats.maxHp);
      const hg = g.createLinearGradient(0, py, 0, py + 28);
      hg.addColorStop(0, c.team === 'player' ? '#4a9ae0' : '#e05a48'); hg.addColorStop(1, c.team === 'player' ? '#1f5f9a' : '#8a2a22');
      g.fillStyle = hg;
      roundRect(g, px + 3, py + 3, Math.max(0, (W - 6) * frac), 22, 3); g.fill();
      g.fillStyle = '#fff'; g.font = `600 13px ${SANS}`; g.textAlign = side;
      g.fillText(`${c.name}  ${Math.max(0, Math.ceil(c.hp))}/${c.stats.maxHp}`, side === 'left' ? px + 10 : px + W - 10, py + 19);
    });
  }

  private bossBar(g: CanvasRenderingContext2D) {
    const bs = this.b.boss!;
    const c = this.b.char(bs.charId);
    if (!c) return;
    const W = Math.min(520, this.cam.viewW * 0.5), x = this.cam.viewW / 2 - W / 2, y = 84;
    g.fillStyle = 'rgba(14,10,8,0.7)'; roundRect(g, x, y, W, 16, 3); g.fill();
    g.strokeStyle = 'rgba(200,160,90,0.7)'; g.lineWidth = 1; g.stroke();
    g.fillStyle = '#b8402a'; roundRect(g, x + 2, y + 2, Math.max(0, (W - 4) * (c.hp / c.stats.maxHp)), 12, 2); g.fill();
    g.strokeStyle = '#fff'; g.lineWidth = 2;
    for (const p of bs.def.phases) { g.beginPath(); g.moveTo(x + W * p, y); g.lineTo(x + W * p, y + 16); g.stroke(); }
    g.fillStyle = '#fff'; g.font = `700 11px ${SERIF}`; g.textAlign = 'center';
    g.fillText(`${bs.def.title.toUpperCase()}: PHASE ${bs.phase + 1}`, this.cam.viewW / 2, y + 12);
  }
}
