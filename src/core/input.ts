/** Keyboard + mouse state for the battle screen. */
export class Input {
  keys = new Set<string>();
  pressed = new Set<string>(); // went down this frame
  released = new Set<string>();
  mouse = { x: 0, y: 0, left: false, right: false, inside: false, /** left the window: it is still where it went out */ outside: false, movedAt: 0, wheel: 0 };
  /** a right click that did not drag the map */
  rightClick = false;
  /** the last press came from a finger */
  touch = false;
  /** the second press of a double-click (it is a mousePressed as well) */
  doublePressed = false;
  private rightFrom = { x: 0, y: 0, moved: false };
  private finger: { id: number; x: number; y: number; dragging: boolean } | null = null;
  mousePressed = false;
  mouseReleased = false;
  private drag: { x: number; y: number } | null = null;
  panDelta = { x: 0, y: 0 };
  private disposers: (() => void)[] = [];

  constructor(canvas: HTMLCanvasElement) {
    const on = <K extends keyof WindowEventMap>(t: K, f: (e: WindowEventMap[K]) => void, target: Window | HTMLElement = window) => {
      target.addEventListener(t, f as EventListener, { passive: false });
      this.disposers.push(() => target.removeEventListener(t, f as EventListener));
    };
    on('keydown', (e) => {
      if ((e.target as HTMLElement)?.tagName === 'INPUT' || (e.target as HTMLElement)?.tagName === 'TEXTAREA') return;
      const k = this.norm(e);
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab', 'Backspace'].includes(k)) e.preventDefault();
      if (!this.keys.has(k)) this.pressed.add(k);
      this.keys.add(k);
    });
    on('keyup', (e) => { const k = this.norm(e); this.keys.delete(k); this.released.add(k); });
    on('blur', () => { this.keys.clear(); this.mouse.left = false; this.mouse.right = false; this.mouse.outside = false; });
    on('mousemove', (e) => {
      const r = canvas.getBoundingClientRect();
      const x = e.clientX - r.left, y = e.clientY - r.top;
      if (this.drag) { this.panDelta.x += x - this.drag.x; this.panDelta.y += y - this.drag.y; this.drag = { x, y }; }
      if (Math.abs(x - this.mouse.x) + Math.abs(y - this.mouse.y) > 1) this.mouse.movedAt = performance.now();
      if (Math.hypot(x - this.rightFrom.x, y - this.rightFrom.y) > 6) this.rightFrom.moved = true;
      this.mouse.x = x; this.mouse.y = y;
    });
    on('mousedown', (e) => {
      if (e.target !== canvas) return;
      if (e.button === 0) { this.mouse.left = true; this.mousePressed = true; if (e.detail >= 2) this.doublePressed = true; }
      else { this.mouse.right = true; this.drag = { x: this.mouse.x, y: this.mouse.y }; this.rightFrom = { x: this.mouse.x, y: this.mouse.y, moved: false }; e.preventDefault(); }
    });
    on('mouseup', (e) => {
      if (e.button === 0) { if (this.mouse.left) this.mouseReleased = true; this.mouse.left = false; }
      else { if (e.button === 2 && this.mouse.right && !this.rightFrom.moved) this.rightClick = true; this.mouse.right = false; this.drag = null; }
    });
    // a finger: a tap arrives as a mouse click as well, a drag moves the map
    on('pointerdown', (e) => {
      this.touch = e.pointerType === 'touch';
      if (this.touch && e.target === canvas && !this.finger) this.finger = { id: e.pointerId, x: e.clientX, y: e.clientY, dragging: false };
    });
    on('pointermove', (e) => {
      if (e.pointerType === 'mouse') this.touch = false;
      const f = this.finger;
      if (!f || f.id !== e.pointerId) return;
      const dx = e.clientX - f.x, dy = e.clientY - f.y;
      if (!f.dragging && Math.hypot(dx, dy) < 10) return;
      this.panDelta.x += dx; this.panDelta.y += dy;
      this.finger = { ...f, x: e.clientX, y: e.clientY, dragging: true };
    });
    for (const t of ['pointerup', 'pointercancel'] as const) on(t, (e) => { if (this.finger?.id === e.pointerId) this.finger = null; });
    on('contextmenu', (e) => { if (e.target === canvas) e.preventDefault(); });
    on('wheel', (e) => { if (e.target === canvas) { this.mouse.wheel += Math.sign((e as WheelEvent).deltaY); e.preventDefault(); } });
    on('mouseenter', () => { this.mouse.inside = true; }, canvas);
    on('mouseleave', () => { this.mouse.inside = false; }, canvas);
    on('mouseleave', () => { this.mouse.outside = true; }, document.documentElement);
    on('mouseenter', () => { this.mouse.outside = false; }, document.documentElement);
  }

  private norm(e: KeyboardEvent): string { return e.code || e.key; }

  down(...codes: string[]): boolean { return codes.some((c) => this.keys.has(c)); }
  hit(...codes: string[]): boolean { return codes.some((c) => this.pressed.has(c)); }
  up(...codes: string[]): boolean { return codes.some((c) => this.released.has(c)); }

  /** call at the end of each rendered frame */
  endFrame(): void {
    this.pressed.clear(); this.released.clear();
    this.mousePressed = false; this.doublePressed = false; this.mouseReleased = false; this.rightClick = false;
    this.mouse.wheel = 0; this.panDelta.x = 0; this.panDelta.y = 0;
  }

  dispose(): void { this.disposers.forEach((d) => d()); }
}
