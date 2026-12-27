import { clamp, lerp } from '../math/vec';
import { PACE } from '../core/pace';

/** World camera: centre position + zoom, with smooth follow and manual pan override. */
export class Camera {
  x = 0;
  y = 0;
  zoom = 0.9;
  targetZoom = 0.9;
  /** extra zoom on top of the player's own (less than 1 while something is moving fast) */
  autoZoom = 1;
  private auto = 1;
  tx = 0;
  ty = 0;
  /** seconds remaining during which manual pan wins over auto-follow */
  manualT = 0;
  /** how tightly it follows */
  grip = PACE.camera.follow;
  /** swinging on a rope: the automatic zoom comes back slowly, so it doesn't pump */
  calm = false;
  /** on its way to another character: where from, and how far (0 to 1) */
  private trip: { x: number; y: number; u: number } | null = null;
  viewW = 1280;
  viewH = 720;

  constructor(private worldW: number, private worldH: number) {}

  resize(w: number, h: number): void { this.viewW = w; this.viewH = h; }

  follow(x: number, y: number, force = false): void {
    if (this.manualT > 0 && !force) return;
    this.tx = x; this.ty = y;
  }

  /** Go to what is followed in one smooth move of PACE.camera.turn seconds. */
  travel(): void { if (this.manualT <= 0) this.trip = { x: this.x, y: this.y, u: 0 }; }
  stopTravel(): void { this.trip = null; }

  pan(dxScreen: number, dyScreen: number): void {
    this.trip = null;
    this.tx -= dxScreen / this.zoom; this.ty -= dyScreen / this.zoom;
    this.x = this.tx; this.y = this.ty;
    this.stayInside();
    this.tx = this.x; this.ty = this.y; // no way to wind up past the edge
    this.manualT = 4;
  }

  /** never zoom out past the point where the map fills the screen's width */
  private get minZoom(): number { return Math.min(1.6, Math.max(0.3, this.viewW / this.worldW)); }
  zoomBy(f: number): void { this.targetZoom = clamp(this.targetZoom * f, this.minZoom, 1.6); }

  update(dt: number): void {
    this.manualT = Math.max(0, this.manualT - dt);
    if (this.targetZoom < this.minZoom) this.targetZoom = this.minZoom;
    const soon = (rate: number) => 1 - Math.exp(-dt * rate);
    // 95% of a zoom is done in PACE.camera.zoom seconds
    const fast = 3 / PACE.camera.zoom;
    if (this.calm) this.auto = lerp(this.auto, this.autoZoom, soon(this.autoZoom < this.auto ? 3 : 1.2));
    else this.auto = lerp(this.auto, this.autoZoom, soon(fast * 2));
    this.zoom = lerp(this.zoom, Math.max(this.minZoom, this.targetZoom * this.auto), soon(fast));
    if (this.trip) {
      const t = this.trip;
      t.u = Math.min(1, t.u + dt / PACE.camera.turn);
      const e = (1 - Math.cos(Math.PI * t.u)) / 2;
      this.x = lerp(t.x, this.tx, e); this.y = lerp(t.y, this.ty, e);
      if (t.u >= 1) this.trip = null;
    } else {
      this.x = lerp(this.x, this.tx, soon(this.grip));
      this.y = lerp(this.y, this.ty, soon(this.grip));
    }
    this.stayInside();
    this.tx = clamp(this.tx, -200, this.worldW + 200);
    this.ty = clamp(this.ty, -400, this.worldH + 100);
  }

  /** the view never leaves the map (some sky above is allowed) */
  private stayInside(): void {
    const hw = this.viewW / 2 / this.zoom, hh = this.viewH / 2 / this.zoom;
    this.x = clamp(this.x, Math.min(hw, this.worldW / 2), Math.max(this.worldW - hw, this.worldW / 2));
    this.y = clamp(this.y, Math.min(-200 + hh, this.worldH / 2), Math.max(this.worldH - hh + 40, this.worldH / 2));
  }

  screenToWorld(sx: number, sy: number): { x: number; y: number } {
    return { x: (sx - this.viewW / 2) / this.zoom + this.x, y: (sy - this.viewH / 2) / this.zoom + this.y };
  }

  worldToScreen(wx: number, wy: number): { x: number; y: number } {
    return { x: (wx - this.x) * this.zoom + this.viewW / 2, y: (wy - this.y) * this.zoom + this.viewH / 2 };
  }

  /** added on top of the current transform, which holds the screen's pixel density */
  apply(ctx: CanvasRenderingContext2D, shakeX = 0, shakeY = 0): void {
    ctx.transform(this.zoom, 0, 0, this.zoom, this.viewW / 2 - this.x * this.zoom + shakeX, this.viewH / 2 - this.y * this.zoom + shakeY);
  }
}
