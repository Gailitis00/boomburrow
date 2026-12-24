/** Rebindable battle actions. Arrow keys always work as secondary movement/aim keys. */
export const ACTIONS = [
  ['left', 'Walk left / swing left'],
  ['right', 'Walk right / swing right'],
  ['up', 'Aim up / shorten rope / fly / glide'],
  ['down', 'Aim down / lengthen rope'],
  ['fire', 'Fire (hold to charge)'],
  ['jump', 'Jump'],
  ['backflip', 'Backflip'],
  ['arsenal', 'Open arsenal'],
  ['skip', 'Skip turn'],
  ['center', 'Re-centre camera'],
  ['debug', 'Debug overlay'],
  ['zoomIn', 'Zoom in'],
  ['zoomOut', 'Zoom out'],
] as const;

export type Action = (typeof ACTIONS)[number][0];

export const DEFAULT_KEYS: Record<Action, string> = {
  left: 'KeyA', right: 'KeyD', up: 'KeyW', down: 'KeyS', fire: 'Space',
  jump: 'KeyF', backflip: 'KeyR', arsenal: 'KeyQ', skip: 'KeyT', center: 'KeyC',
  debug: 'KeyG', zoomIn: 'Equal', zoomOut: 'Minus',
};

/** Fallback keys that always work alongside the binding. */
export const ALT_KEYS: Partial<Record<Action, string[]>> = {
  left: ['ArrowLeft'], right: ['ArrowRight'], up: ['ArrowUp'], down: ['ArrowDown'],
  arsenal: ['Tab'], debug: ['F3'], zoomIn: ['NumpadAdd'], zoomOut: ['NumpadSubtract'],
};

/** Reserved: Escape (pause) and Digit1-8 (quick bar) cannot be bound. */
export const RESERVED = new Set(['Escape', 'Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8']);

export function keyLabel(code: string): string {
  if (!code) return '—';
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  const map: Record<string, string> = { Space: 'Space', Equal: '=', Minus: '-', ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓', ShiftLeft: 'L-Shift', ShiftRight: 'R-Shift', ControlLeft: 'L-Ctrl', ControlRight: 'R-Ctrl', AltLeft: 'L-Alt', Enter: 'Enter', Backspace: 'Backspace', Tab: 'Tab', CapsLock: 'Caps' };
  return map[code] ?? code.replace('Numpad', 'Num ');
}

/** Bind `action` to `code`; if another action used that key, the two swap keys. */
export function rebind(keys: Record<string, string>, action: Action, code: string): Record<string, string> {
  const next = { ...DEFAULT_KEYS, ...keys };
  const prev = next[action];
  for (const a of Object.keys(next)) if (a !== action && next[a as Action] === code) next[a as Action] = prev;
  next[action] = code;
  return next;
}

export function sanitizeKeys(raw: unknown): Record<Action, string> {
  const out = { ...DEFAULT_KEYS };
  if (raw && typeof raw === 'object') {
    for (const [a] of ACTIONS) {
      const v = (raw as Record<string, unknown>)[a];
      if (typeof v === 'string' && v && !RESERVED.has(v)) out[a] = v;
    }
  }
  // de-duplicate: if two actions share a key, later ones fall back to defaults
  const seen = new Set<string>();
  for (const [a] of ACTIONS) { if (seen.has(out[a])) out[a] = DEFAULT_KEYS[a]; seen.add(out[a]); }
  return out;
}
