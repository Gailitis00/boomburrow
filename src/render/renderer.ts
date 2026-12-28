/** Draws a Battle: parallax, terrain, water, entities, fx, preview, debug and canvas HUD. */
import { AbilityFx, drawGhostFlames, drawLanternGlow, drawTrapOutline } from './abilityFx';
import { drawPuddles } from './puddles';
import { drawLampLight } from './lampLight';
import { BACKFLIP_SPOTS, FLOOR } from '../terrain/backflipLevel';
import type { Battle } from '../game/battle';
import type { Character } from '../data/types';
import { Camera } from './camera';
import { Parallax } from './parallax';
import { TerrainView } from './terrainView';
import { MapGround } from './mapGround';
import { MapScene } from './mapScene';
import { drawHazard } from './hazards';
import { OilView, drawMark } from './oilBarrels';
import { SPECIAL_LEVEL } from '../terrain/specialLevel';
import { drawMagnets, drawSwapAim } from './specials';
import { TITAN_ID } from '../game/specials';
import { METEOR_LEVEL } from '../terrain/meteorLevel';
import { drawMetal, MeteorSky } from './meteorShower';
import { drawCalledMark, drawHitGround, drawTargetMark } from './targetMark';
import { planeAt, planesClimb, PLANE_Y, type AirRaid } from '../game/airRaid';
import { targetKind } from '../game/targeting';
import type { TargetView } from '../ui/targeting';
import type { BarrelSpot } from '../game/oilBarrels';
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
import { windShare } from '../game/chestAbilities';
import { PHYS } from '../physics/constants';
import type { Projectile } from '../physics/projectile';
import { WeaponFx, drawBubble, drawEmber, drawFlying, drawGas, drawPellet, drawPlanes, insideBarrel } from './weaponFx';

export interface ViewState {
  debug: boolean;
  mouseWorld: { x: number; y: number } | null;
  fps: number;
  /** the marker of a weapon that is used by clicking a spot (null when there is none) */
  target: TargetView | null;
  /** hanging on the rope with the mouse in use: where the next hook would go (screen angle, up is positive) */
  nextHook: number | null;
  /** where the oil barrel in hand would land */
  barrel: BarrelSpot | null;
}

/** seconds */
const AFTER = 0.9;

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
  private abilityFx = new AbilityFx();
  private oil = new OilView();
  /** a strike just ended here: the camera stays a moment before it goes back to the player */
  private after = { x: 0, y: 0, t: 0 };
  private meteorSky = new MeteorSky();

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
    this.oil.update(this.b, dt);
    this.weaponFx.update(this.b.weaponEvents, this.b.chars, dt, this.b.projectiles);
    this.abilityFx.update(this.b.abilityEvents, dt);
    for (const ev of this.b.terrainEvents) (this.ground ?? this.terrainView)!.apply(ev);
    this.b.terrainEvents.length = 0;
    // follow: projectile > current character
    const p = this.b.projectiles[0];
    const cur = this.b.current();
    const crate = this.b.crates.find((c) => !c.landed);
    this.cam.autoZoom = 1;
    this.meteorSky.update(this.b.shower, dt);
    this.after.t -= dt;
    const raid = this.b.raids.at(-1), mark = this.b.mark;
    if (raid && (raid.dropped < raid.count || p)) this.followRaid(raid, p);
    else if (this.b.shower) {
      // the whole area, with some sky to see them coming
      this.cam.autoZoom = 0.82;
      this.cam.follow(this.b.shower.x, this.b.shower.y - 130, false);
      this.after = { x: this.b.shower.x, y: this.b.shower.y - 130, t: AFTER };
    } else if (p) {
      this.cam.follow(p.x, Math.max(p.y, -100), false);
      if (mark || p.weaponId === 'airstrike' || p.weaponId === TITAN_ID) this.after = { x: mark?.x ?? p.x, y: mark?.y ?? p.y, t: AFTER };
    } else if (this.after.t > 0) this.cam.follow(this.after.x, this.after.y, false);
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

  /** The marker, the planes coming in, then the bombs on their way down. */
  private followRaid(r: AirRaid, bomb: Projectile | undefined): void {
    const cam = this.cam, plane = planeAt(r);
    cam.autoZoom = 0.76;
    // as high as it can look with the target still in view, so the planes show too when the map is not too tall
    const high = Math.max(r.y - cam.viewH * 0.3 / cam.zoom, PLANE_Y - 125 + (cam.viewH / 2) / cam.zoom), y = Math.min(r.y, high);
    if (plane === null) cam.follow(r.x, y); // up already, so the planes are in view as they arrive
    else if (!bomb) cam.follow(r.x + Math.max(-1, Math.min(1, (plane - r.x) / 900)) * 260, Math.min(y, PLANE_Y - 125 + (cam.viewH / 2) / cam.zoom));
    else cam.follow(bomb.x, Math.max(y, Math.min(r.y - 40, bomb.y)));
    this.after = { x: r.x, y: r.y - 40, t: AFTER };
  }

  draw(g: CanvasRenderingContext2D, view: ViewState): void {
    const b = this.b, cam = this.cam;
    // the caller scales to the screen's pixel density (2-3x on phones): build on that instead of resetting it
    const screen = g.getTransform();
    if (this.scene) this.scene.drawBehind(g, cam); else this.parallax!.draw(g, cam, this.time);
    this.meteorSky.drawSky(g, cam);
    const sx = b.shake ? (Math.random() - 0.5) * b.shake : 0;
    const sy = b.shake ? (Math.random() - 0.5) * b.shake : 0;
    cam.apply(g, sx, sy);

    this.drawClouds(g);
    if (this.ground) this.ground.draw(g);
    else { g.drawImage(this.terrainView!.backdrop, 0, 0); g.drawImage(this.terrainView!.canvas, 0, 0); }
    if (b.setup.practice === 'meteors') drawMetal(g, METEOR_LEVEL.metal);
    if (b.setup.practice === 'specials') drawMetal(g, SPECIAL_LEVEL.metal);
    if (b.map) drawLampLight(g, b.map, b.isSolid);
    this.drawTelegraphs(g);
    for (const gr of b.graves) this.drawGrave(g, gr.x, gr.y);
    for (const h of b.hazards) drawHazard(g, h, this.time);
    this.oil.drawBarrels(g, b, this.time);
    for (const cr of b.crates) this.drawCrate(g, cr);
    for (const f of b.flags) this.drawFlag(g, f);
    if (b.setup.practice === 'backflip') this.drawLedgeSigns(g);
    this.rope.drawBehind(g, b.chars);
    const cur = b.current();
    // whose turn it is goes on top, so a weapon in use never hides behind someone standing close
    for (const c of b.chars) if (c.alive && c !== cur) this.drawChar(g, c, false);
    if (cur?.alive) this.drawChar(g, cur, true);
    if (b.map?.puddles) drawPuddles(g, b.map, b.terrain, b.theme.water, this.time);
    this.ground?.drawFront(g);
    this.oil.drawInHands(g, b);
    this.anim.drawEffects(g);
    this.rope.drawFront(g);
    this.oil.drawLand(g, b, this.time);
    this.drawFires(g);
    for (const e of b.embers) drawEmber(g, e.x, e.y, this.time, e.turns <= 0);
    this.weaponFx.drawTrails(g);
    for (const r of b.raids) { const x = planeAt(r); if (x !== null) drawPlanes(g, x, PLANE_Y, r.dir, planesClimb(r), this.time); }
    drawMagnets(g, b, this.time);
    this.drawProjectiles(g);
    this.drawParticles(g);
    this.weaponFx.drawImpacts(g);
    this.abilityFx.draw(g, b.chars);
    this.drawBolts(g);
    if (this.scene) this.scene.drawLiquid(g, b.waterLevel, this.time); else this.drawWater(g);
    this.oil.drawFloating(g, b, this.time);
    if (cur && cur.alive) this.drawAim(g, cur, view);
    if (view.target) drawHitGround(g, view.target.ground, cam.zoom, this.time);
    if (b.mark) drawCalledMark(g, b.mark, cam.zoom, b.strikeDir());
    const me = b.localHero();
    if (me?.alive && passiveValue(me, 'guiding_light') > 0) for (const h of b.hazards) drawTrapOutline(g, h, this.time);
    for (const c of b.chars) if (c.alive) this.drawBars(g, c, c === cur);
    this.drawFloaters(g);
    if (view.debug) this.drawDebug(g, view);

    g.setTransform(screen);
    this.abilityFx.drawFlash(g, cam.viewW, cam.viewH);
    if (view.target) { const s = cam.worldToScreen(view.target.x, view.target.y); drawTargetMark(g, s.x, s.y, view.target.dir, view.target.ok, this.time); }
    this.drawHud(g, view);
  }

  // ------------------------------------------------------------------ world
  private drawClouds(g: CanvasRenderingContext2D) {
    for (const cl of this.b.clouds) {
      drawGas(g, cl.x, cl.y, cl.r, this.time, cl.turns <= 1);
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
    if (passiveValue(c, 'guiding_light') > 0) drawLanternGlow(g, c.x, c.y - c.look.size, c.look.size, this.time);
    // shadow
    if (c.rope?.state !== 'attached') { g.fillStyle = 'rgba(0,0,0,0.18)'; g.beginPath(); g.ellipse(c.x, c.y + 1, c.look.size * 0.9, 3, 0, 0, Math.PI * 2); g.fill(); }
    if (active && c.rope?.state !== 'attached') {
      g.fillStyle = c.team === 'player' ? '#5aff7a' : '#ff5a5a';
      const by = c.y - c.look.size * 2 - 52 + Math.sin(this.time * 5) * 3;
      g.beginPath(); g.moveTo(c.x - 7, by); g.lineTo(c.x + 7, by); g.lineTo(c.x, by + 9); g.closePath(); g.fill();
    }
    let pose = this.rope.pose(c, this.anim.pose(c));
    const put = this.oil.putDown(this.b, c);
    if (put && pose) pose = { ...pose, lean: pose.lean + 0.2 * put.dip, sy: pose.sy * (1 - 0.16 * put.dip), sx: pose.sx * (1 + 0.1 * put.dip) };
    drawCharacter(g, c, this.time, active, pose, this.weaponFx, put);
    if (c.statuses.some((s) => s.id === 'shield')) { g.save(); g.translate(c.x, c.y - c.look.size); drawBubble(g, c.look.size * 1.7, this.time); g.restore(); }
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
      g.fillStyle = { poison: '#8fd13a', frozen: '#aae6ff', shield: '#6fb0ff', armored: '#c0c8d0', burning: '#ff8a3a', oiled: '#4a3a5e', wet: '#bdebf5' }[s.id];
      if (s.ghost) g.fillStyle = '#4fe07a';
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
      if (!c.alive || !(c.burnT || c.statuses.some((s) => s.id === 'burning'))) continue;
      if (c.statuses.some((s) => s.ghost)) { drawGhostFlames(g, c.x, c.y, c.look.size, t); continue; }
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
      if (!p.isSub && insideBarrel(p.weaponId, this.b.char(p.ownerId)?.look.size ?? 15, p.travelled ?? 0)) continue;
      if (p.spec.kind === 'pellets') { g.save(); g.translate(p.x, p.y); g.rotate(Math.atan2(p.vy, p.vx)); drawPellet(g, p.weaponId, (p.spec.count ?? 5) > 7); g.restore(); }
      else drawFlying(g, p);
      this.drawFuse(g, p);
    }
  }

  /** Seconds left on a grenade or dynamite. */
  private drawFuse(g: CanvasRenderingContext2D, p: Projectile): void {
    if (p.spec.kind !== 'grenade' && p.spec.kind !== 'dynamite') return;
    const big = p.spec.kind === 'dynamite', txt = String(Math.ceil(Math.max(0, p.fuse))), y = p.y - (big ? 48 : 20);
    g.fillStyle = big ? '#ffdc7a' : '#fff'; g.font = `bold ${big ? 18 : 14}px system-ui`; g.textAlign = 'center';
    g.strokeStyle = '#2a1a2e'; g.lineWidth = 4; g.lineJoin = 'round'; g.strokeText(txt, p.x, y); g.fillText(txt, p.x, y);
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
    g.save(); g.lineJoin = 'round'; g.lineCap = 'round';
    for (const b of this.b.bolts) {
      const dx = b.x1 - b.x0, dy = b.y1 - b.y0, n = Math.max(3, Math.round(Math.hypot(dx, dy) / 26)), path = new Path2D();
      path.moveTo(b.x0, b.y0);
      for (let i = 1; i < n; i++) path.lineTo(b.x0 + (dx * i) / n + (Math.random() - 0.5) * 18, b.y0 + (dy * i) / n + (Math.random() - 0.5) * 18);
      path.lineTo(b.x1, b.y1);
      for (const [color, width] of [['#2a1a2e', 9], ['#ffc82e', 5.5], ['#fffde0', 2.2]] as const) { g.strokeStyle = color; g.lineWidth = width; g.stroke(path); }
    }
    g.restore();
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
    if (c.ai || b.placing()) return;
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
    if (spec.kind === 'barrel') { if (view.barrel) drawMark(g, view.barrel, this.time); return; }
    const cy = c.y - c.look.size;
    if (targetKind(spec)) return; // a marker at the mouse instead
    // no crosshair for weapons that aren't aimed
    if (['jetpack', 'heal', 'shield', 'bunker', 'dynamite', 'hammer'].includes(spec.kind)) return;
    if (spec.kind === 'swap') { drawSwapAim(g, b, c, this.time); return; }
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
      env: { wind: b.wind, windFactor: spec.windFactor * windShare(c), gravityFactor: spec.gravityFactor },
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
    // timer, wind, player cards, banner and charge bar are the DOM HUD (ui/battleHud.ts)
    const cur = b.current();
    // boss bar
    if (b.boss) this.bossBar(g);
    if (cur && !cur.ai && b.phase === 'aim') {
      if (cur.jetFuel > 0 && !cur.rope) {
        g.fillStyle = '#ffd24a'; g.font = 'bold 13px system-ui'; g.textAlign = 'center';
        g.fillText(`JETPACK ${cur.jetFuel.toFixed(1)}s: hold W/↑ to fly, A/D to steer`, W / 2, this.cam.viewH - 150);
      }
    }
    if (view.barrel) {
      const text = view.barrel.ok ? 'Press SPACE to put it down' : view.barrel.why;
      g.font = 'bold 13px system-ui'; g.textAlign = 'center'; g.lineJoin = 'round'; g.lineWidth = 4; g.strokeStyle = 'rgba(20,12,22,0.75)';
      g.strokeText(text, W / 2, this.cam.viewH - 116); g.fillStyle = view.barrel.ok ? '#fff' : '#ffb0b0'; g.fillText(text, W / 2, this.cam.viewH - 116);
    }
    if (cur && b.isLocalTurn() && b.canAim() && b.weaponSpec(cur)?.rooted) {
      const text = '\u26a0 Can\u2019t move after throwing', y = this.cam.viewH - 142;
      g.font = 'bold 14px system-ui'; g.textAlign = 'center';
      const w = g.measureText(text).width + 24;
      g.fillStyle = 'rgba(42,26,46,.85)'; roundRect(g, W / 2 - w / 2, y - 17, w, 25, 9); g.fill(); g.strokeStyle = '#ff7a5a'; g.lineWidth = 1.5; g.stroke();
      g.fillStyle = '#ffd0b8'; g.fillText(text, W / 2, y);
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

  /** Backflip test level: how high each ledge is. */
  private drawLedgeSigns(g: CanvasRenderingContext2D) {
    g.save(); g.textAlign = 'center'; g.lineJoin = 'round'; g.font = 'bold 15px system-ui, sans-serif'; g.strokeStyle = '#2a1a2e'; g.lineWidth = 4; g.fillStyle = '#ffffff';
    for (const s of BACKFLIP_SPOTS) { g.strokeText(s.label, s.top.x, FLOOR + 24); g.fillText(s.label, s.top.x, FLOOR + 24); }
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

  private bossBar(g: CanvasRenderingContext2D) {
    const bs = this.b.boss!;
    const c = this.b.char(bs.charId);
    if (!c) return;
    const W = Math.min(520, this.cam.viewW * 0.5), x = this.cam.viewW / 2 - W / 2, y = 128;
    g.fillStyle = 'rgba(14,10,8,0.7)'; roundRect(g, x, y, W, 16, 3); g.fill();
    g.strokeStyle = 'rgba(200,160,90,0.7)'; g.lineWidth = 1; g.stroke();
    g.fillStyle = '#b8402a'; roundRect(g, x + 2, y + 2, Math.max(0, (W - 4) * (c.hp / c.stats.maxHp)), 12, 2); g.fill();
    g.strokeStyle = '#fff'; g.lineWidth = 2;
    for (const p of bs.def.phases) { g.beginPath(); g.moveTo(x + W * p, y); g.lineTo(x + W * p, y + 16); g.stroke(); }
    g.fillStyle = '#fff'; g.font = `700 11px ${SERIF}`; g.textAlign = 'center';
    g.fillText(`${bs.def.title.toUpperCase()}: PHASE ${bs.phase + 1}`, this.cam.viewW / 2, y + 12);
  }
}
