/**
 * Blacksmith forge scene for the Workbench: a glowing furnace at the back, the item being made lying on
 * an anvil in the middle, and everything it needs hanging from hooks on a beam. Crafting swings the
 * hammer onto the anvil and throws sparks before the result appears.
 */
import { h } from './dom';
import { synth } from '../audio/synth';

export interface HookNeed { img?: string; icon?: HTMLElement; label: string; amount: string; ok: boolean }

export interface SmithyOpts {
  itemImg: string;
  title: string;
  info: (HTMLElement | string)[];
  needs: HookNeed[];
  button: string | (HTMLElement | string)[];
  canCraft: boolean;
  /** greyed out with a padlock (level too low) */
  locked?: boolean;
  /** extra control under the main button (e.g. discard) */
  extra?: HTMLElement;
  /** does the craft; called when the hammer lands */
  onCraft: () => void;
}

export function smithyScene(o: SmithyOpts): HTMLElement {
  const hooks = h('div', { class: 'smithy-hooks' }, ...o.needs.map((n, i) =>
    h('div', { class: `hook ${n.ok ? 'ok' : 'no'}`, style: `--sway:${(i % 2 ? 1 : -1) * (1.5 + (i % 3))}deg; --delay:${(i * 0.37) % 1.3}s` },
      h('i', { class: 'hook-string' }),
      h('div', { class: 'hook-tag' }, n.img ? h('img', { src: n.img, alt: '' }) : n.icon ?? '', h('b', {}, n.amount), h('small', {}, n.label)))));
  const sparks = h('div', { class: 'sparks' });
  const hammer = h('div', { class: 'hammer' }, h('i', { class: 'hammer-handle' }), h('i', { class: 'hammer-head' }));
  const item = h('img', { class: 'anvil-item', src: o.itemImg, alt: '' });
  const btn = h('button', { class: `btn big ${o.canCraft ? 'green' : ''} ${o.locked ? 'locked' : ''} smithy-btn`, disabled: !o.canCraft },
    ...(o.locked ? [h('span', { class: 'btn-lock' }, '🔒')] : []), ...(Array.isArray(o.button) ? o.button : [o.button])) as HTMLButtonElement;
  const scene = h('div', { class: 'smithy' },
    h('div', { class: 'furnace' }, h('div', { class: 'furnace-mouth' }, h('i', { class: 'flame f1' }), h('i', { class: 'flame f2' }), h('i', { class: 'flame f3' })), h('div', { class: 'furnace-glow' })),
    h('div', { class: 'smithy-beam' }), hooks,
    h('div', { class: 'smithy-note' }, h('h3', {}, o.title), ...o.info),
    h('div', { class: 'anvil-wrap' }, item, h('div', { class: 'anvil' }, h('i', { class: 'anvil-horn' }), h('i', { class: 'anvil-face' }), h('i', { class: 'anvil-waist' }), h('i', { class: 'anvil-foot' })), hammer, sparks),
    h('div', { class: 'smithy-action' }, btn, o.extra ?? ''));
  btn.addEventListener('click', () => {
    if (!o.canCraft || btn.disabled) return;
    btn.disabled = true;
    hammer.classList.remove('swing'); void hammer.offsetWidth; hammer.classList.add('swing');
    let hits = 0;
    const strike = () => {
      hits++;
      synth.play('anvil');
      item.classList.remove('bump'); void item.offsetWidth; item.classList.add('bump');
      burst(sparks, 16 + hits * 4);
      if (hits < 3) setTimeout(strike, 420);
      else setTimeout(() => { scene.classList.add('done'); synth.play('win'); setTimeout(o.onCraft, 450); }, 350);
    };
    setTimeout(strike, 260);
  });
  return scene;
}

function burst(host: HTMLElement, n: number): void {
  for (let i = 0; i < n; i++) {
    const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.6;
    const d = 50 + Math.random() * 110;
    const s = h('i', { class: 'spark', style: `--dx:${Math.cos(a) * d}px; --dy:${Math.sin(a) * d + 40}px; --t:${0.35 + Math.random() * 0.45}s; --sz:${2 + Math.random() * 3}px` });
    host.append(s);
    setTimeout(() => s.remove(), 900);
  }
}
