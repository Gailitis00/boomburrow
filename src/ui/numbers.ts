/** Counter numbers: never squeezed, shortened until they fit. */
/** Ways to write a number, longest first: 99,981 → 99.9K → 99K. */
export function numberForms(n: number): string[] {
  const out = [n.toLocaleString('en-US')];
  for (const [d, u] of [[1e3, 'K'], [1e6, 'M'], [1e9, 'B']] as const) {
    if (n < d) break;
    const v = Math.floor(n / d * 10) / 10;
    if (v < 1000) out.push(`${v}${u}`);
    if (Math.floor(n / d) < 1000) out.push(`${Math.floor(n / d)}${u}`);
  }
  return [...new Set(out)];
}

/** Write `n` into `el` in the longest form that is at most `maxW` wide (in the element's own units). */
export function shortestFit(el: HTMLElement, n: number, maxW: number): void {
  el.title = `${el.title.split(':')[0]}: ${n.toLocaleString('en-US')}`;
  for (const f of numberForms(n)) { el.textContent = f; if (el.scrollWidth <= maxW) return; }
}
