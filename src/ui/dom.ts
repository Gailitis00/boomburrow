/** Minimal DOM helpers (no framework). Text is always set via textContent. */
import { PACE } from '../core/pace';
type Child = Node | string | number | null | undefined | false;
type Attrs = Record<string, string | number | boolean | EventListener | undefined> & { style?: string };

export function h<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Attrs = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === false) continue;
    if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v as EventListener);
    else if (k === 'class') el.className = String(v);
    else if (k === 'style') el.setAttribute('style', String(v));
    else if (v === true) el.setAttribute(k, '');
    else el.setAttribute(k, String(v));
  }
  for (const c of children) {
    if (c === null || c === undefined || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}

export function clear(el: HTMLElement): void { while (el.firstChild) el.removeChild(el.firstChild); }

let toastBox: HTMLElement | null = null;
export function toast(msg: string, kind: 'ok' | 'bad' | 'info' = 'info'): void {
  if (!toastBox) { toastBox = h('div', { class: 'toasts' }); document.body.append(toastBox); }
  const t = h('div', { class: `toast ${kind}` }, msg);
  toastBox.append(t);
  setTimeout(() => t.classList.add('out'), 2200);
  setTimeout(() => t.remove(), 2700);
}

/** Modal with a title and close button. Returns { root, body, close }. */
export function modal(title: string, onClose?: () => void, cls = ''): { root: HTMLElement; body: HTMLElement; close: () => void } {
  const body = h('div', { class: 'modal-body' });
  let closed = false;
  const close = () => {
    if (closed) return;
    closed = true;
    document.removeEventListener('keydown', esc);
    root.classList.add('out');
    setTimeout(() => root.remove(), (PACE.menu.close * 1000) / PACE.gameSpeed);
    onClose?.();
  };
  const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
  const root = h('div', { class: 'modal-back' },
    h('div', { class: `modal ${cls}` },
      h('div', { class: 'modal-head' }, h('div', { class: 'modal-title' }, title), h('button', { class: 'x', onclick: close, title: 'Close (Esc)' }, '✕')),
      body));
  document.addEventListener('keydown', esc);
  document.getElementById('ui')!.append(root);
  return { root, body, close };
}
