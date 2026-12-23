/** Phones play sideways: while one is held upright, a full-screen notice covers the game (shown by src/turnPhone.css). */
import { h } from './dom';
import phone from '../assets/turn-phone.svg?url';
import arrow from '../assets/turn-arrow.svg?url';
import rat from '../assets/rat.svg?url';

/** Same condition as in src/turnPhone.css. Touch screens only, so a narrow window on a computer still works. */
const upright = window.matchMedia('(orientation: portrait) and (pointer: coarse) and (max-width: 600px)');

export const heldUpright = (): boolean => upright.matches;

/** `lock` is missing on iPhones and from TypeScript's own types */
type Lockable = ScreenOrientation & { lock?: (o: 'landscape') => Promise<void> };

export function mountTurnPhone(): void {
  const orientation = screen.orientation as Lockable | undefined;
  const canTurn = !!orientation?.lock && document.fullscreenEnabled;
  const button = h('button', { class: 'turn-btn', onclick: async () => {
    try {
      // browsers only allow turning the screen from full screen
      if (!document.fullscreenElement) await document.documentElement.requestFullscreen();
      await orientation!.lock!('landscape');
    } catch {
      if (document.fullscreenElement) void document.exitFullscreen();
      button.remove(); // this phone won't let us: the player has to turn it
    }
  } }, 'Turn it for me');
  document.body.append(h('div', { class: 'turn-phone', role: 'alertdialog', 'aria-label': 'Turn your phone sideways' },
    h('div', { class: 'turn-art' },
      h('img', { class: 'turn-arrow', src: arrow, alt: '' }),
      h('img', { class: 'turn-device', src: phone, alt: '' }),
      h('img', { class: 'turn-rat', src: rat, alt: '' })),
    h('h2', {}, 'Turn your phone sideways'),
    h('p', {}, 'Boomburrow is played sideways.'),
    canTurn ? button : ''));
}
