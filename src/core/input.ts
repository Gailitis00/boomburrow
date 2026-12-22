/** Keyboard + mouse state for the battle screen. */
export class Input {
  keys = new Set<string>();
  pressed = new Set<string>(); // went down this frame
  released = new Set<string>();
  mouse = { x: 0, y: 0, left: false, right: false, inside: false, movedAt: 0, wheel: 0 };
  mousePressed = false;
  mouseReleased = false;
  /** canvas position of a left double-click this frame */
  dblClick: { x: number; y: number } | null = null;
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
    on('blur', () => { this.keys.clear(); this.mouse.left = false; this.mouse.right = false; });
    on('mousemove', (e) => {
      const r = canvas.getBoundingClientRect();
      const x = e.clientX - r.left, y = e.clientY - r.top;
      if (this.drag) { this.panDelta.x += x - this.drag.x; this.panDelta.y += y - this.drag.y; this.drag = { x, y }; }
      if (Math.abs(x - this.mouse.x) + Math.abs(y - this.mouse.y) > 1) this.mouse.movedAt = performance.now();
      this.mouse.x = x; this.mouse.y = y;
    });
    on('mousedown', (e) => {
      if (e.target !== canvas) return;
      if (e.button === 0) { this.mouse.left = true; this.mousePressed = true; }
      else { this.mouse.right = true; this.drag = { x: this.mouse.x, y: this.mouse.y }; e.preventDefault(); }
    });
    on('mouseup', (e) => {
      if (e.button === 0) { if (this.mouse.left) this.mouseReleased = true; this.mouse.left = false; }
      else { this.mouse.right = false; this.drag = null; }
    });
    on('dblclick', (e) => {
      if (e.target !== canvas || e.button !== 0) return;
      const r = canvas.getBoundingClientRect();
      this.dblClick = { x: e.clientX - r.left, y: e.clientY - r.top };
      e.preventDefault();
    });
    on('contextmenu', (e) => { if (e.target === canvas) e.preventDefault(); });
    on('wheel', (e) => { if (e.target === canvas) { this.mouse.wheel += Math.sign((e as WheelEvent).deltaY); e.preventDefault(); } });
    on('mouseenter', () => { this.mouse.inside = true; }, canvas);
    on('mouseleave', () => { this.mouse.inside = false; }, canvas);
  }

  private norm(e: KeyboardEvent): string { return e.code || e.key; }

  down(...codes: string[]): boolean { return codes.some((c) => this.keys.has(c)); }
  hit(...codes: string[]): boolean { return codes.some((c) => this.pressed.has(c)); }
  up(...codes: string[]): boolean { return codes.some((c) => this.released.has(c)); }

  /** call at the end of each rendered frame */
  endFrame(): void {
    this.pressed.clear(); this.released.clear();
    this.mousePressed = false; this.mouseReleased = false; this.dblClick = null;
    this.mouse.wheel = 0; this.panDelta.x = 0; this.panDelta.y = 0;
  }

  dispose(): void { this.disposers.forEach((d) => d()); }
}
