import { PHYS } from '../physics/constants';

/**
 * Fixed-timestep loop: simulation always advances in PHYS.DT steps, so physics is
 * identical at 60/120/144 Hz. Frame time is clamped (tab switches, hitches) and the
 * number of catch-up steps per frame is capped.
 */
export function startLoop(update: (dt: number) => void, render: (frameDt: number) => void): () => void {
  let last = performance.now();
  let acc = 0;
  let running = true;
  const frame = (now: number) => {
    if (!running) return;
    const frameDt = Math.min((now - last) / 1000, PHYS.MAX_FRAME);
    last = now;
    acc += frameDt;
    let steps = 0;
    while (acc >= PHYS.DT && steps < 24) { update(PHYS.DT); acc -= PHYS.DT; steps++; }
    if (steps >= 24) acc = 0;
    render(frameDt);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  return () => { running = false; };
}
