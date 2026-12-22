/** A thick cartoon wooden shelf. Items stand on planks; arrow buttons flip between pages instead of scrolling. */
import { h } from './dom';

/** remembers which page each shelf was on, so equipping an item does not jump back to page 1 */
const pages = new Map<string, number>();

export interface ShelfOpts {
  key: string;
  title?: string;
  cols: number;
  rows: number;
  items: HTMLElement[];
  empty?: string;
  cls?: string;
}

export function woodShelf(o: ShelfOpts): HTMLElement {
  const per = o.cols * o.rows;
  const count = Math.max(1, Math.ceil(o.items.length / per));
  let page = Math.min(pages.get(o.key) ?? 0, count - 1);
  const body = h('div', { class: 'shelf-body', style: `--cols:${o.cols}` });
  const label = h('span', { class: 'shelf-page' });
  const prev = h('button', { class: 'shelf-arrow prev', title: 'Previous shelf' }, '◀');
  const next = h('button', { class: 'shelf-arrow next', title: 'Next shelf' }, '▶');
  const draw = () => {
    pages.set(o.key, page);
    body.replaceChildren();
    for (let r = 0; r < o.rows; r++) {
      const row = h('div', { class: 'shelf-row' });
      for (let c = 0; c < o.cols; c++) row.append(o.items[page * per + r * o.cols + c] ?? h('div', { class: 'shelf-item empty' }));
      body.append(row);
    }
    label.textContent = `${page + 1} / ${count}`;
    (prev as HTMLButtonElement).disabled = page === 0;
    (next as HTMLButtonElement).disabled = page >= count - 1;
  };
  prev.addEventListener('click', () => { if (page > 0) { page--; draw(); } });
  next.addEventListener('click', () => { if (page < count - 1) { page++; draw(); } });
  draw();
  return h('div', { class: `shelf ${o.cls ?? ''}` },
    o.title ? h('div', { class: 'shelf-sign' }, o.title) : '',
    body,
    o.items.length ? '' : h('p', { class: 'shelf-empty' }, o.empty ?? ''),
    count > 1 ? h('div', { class: 'shelf-nav' }, prev, label, next) : '');
}
