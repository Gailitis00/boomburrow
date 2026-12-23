/**
 * Portraits for the treasure map: a character's own picture, redrawn as a brown ink sketch on parchment.
 * Outlines stay solid ink, a line is drawn around the figure and wherever two colours meet, dark areas are hatched, and everything wobbles a little.
 */

/** The two colours of the map (same as in the drawing of the table and in arena.css). */
export const MAP_PAPER = [240, 217, 164] as const, MAP_INK = [90, 52, 38] as const;

/** RGBA pixels of a W x H picture → the same size in two colours (transparent stays transparent). */
export function inkPixels(src: Uint8ClampedArray, W: number, H: number): Uint8ClampedArray {
  const out = new Uint8ClampedArray(src.length), u = W / 300; // line sizes are for a 300px picture
  const at = (x: number, y: number) => (Math.min(H - 1, Math.max(0, Math.round(y))) * W + Math.min(W - 1, Math.max(0, Math.round(x)))) * 4;
  const far = (i: number, j: number) => Math.abs(src[i] - src[j]) + Math.abs(src[i + 1] - src[j + 1]) + Math.abs(src[i + 2] - src[j + 2]);
  const r = 1.7 * u, wobble = 1.6 * u;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    // read a little beside the pixel, by an amount that changes slowly: the line of an unsteady hand
    const X = x / u, Y = y / u;
    const sx = x + wobble * (Math.sin(Y * 0.11 + 1) + Math.sin(X * 0.07 + Y * 0.19)), sy = y + wobble * (Math.sin(X * 0.12) + Math.sin(Y * 0.06 - X * 0.17));
    const i = at(sx, sy), o = (y * W + x) * 4;
    if (src[i + 3] < 200) continue; // outside, or the soft shadow on the ground
    const outline = Math.abs(src[i] - 42) + Math.abs(src[i + 1] - 26) + Math.abs(src[i + 2] - 46) < 34;
    const light = src[i] * 0.3 + src[i + 1] * 0.59 + src[i + 2] * 0.11;
    const edge = !outline && (far(at(sx - r, sy), at(sx + r, sy)) > 125 || far(at(sx, sy - r), at(sx, sy + r)) > 125);
    const rim = [[-1, 0], [1, 0], [0, -1], [0, 1]].some(([dx, dy]) => src[at(sx + dx * 4 * u, sy + dy * 4 * u) + 3] < 200);
    const a = (X + Y) % 13, b = (X - Y + 1300) % 13;
    const hatched = (light < 105 && a < 3.4) || (light < 48 && b < 3.4);
    const c = outline || edge || rim || hatched ? MAP_INK : MAP_PAPER;
    out[o] = c[0]; out[o + 1] = c[1]; out[o + 2] = c[2]; out[o + 3] = 255;
  }
  return out;
}

const cache = new Map<string, string>();

/** Turn the picture in this <img> into an ink sketch as soon as it has loaded. It has the class "inked" once that is done. */
export function inkImage(img: HTMLImageElement): HTMLImageElement {
  const known = cache.get(img.src);
  if (known) { img.src = known; img.classList.add('inked'); return img; }
  img.addEventListener('load', () => {
    const from = img.src;
    if (img.classList.contains('inked') || from.includes('#')) return; // done, or a stand-in that is about to be replaced (portraitURL)
    let url = cache.get(from);
    if (!url) {
      const cv = document.createElement('canvas');
      cv.width = img.naturalWidth; cv.height = img.naturalHeight;
      const g = cv.getContext('2d')!;
      g.drawImage(img, 0, 0);
      const px = g.getImageData(0, 0, cv.width, cv.height);
      px.data.set(inkPixels(px.data, cv.width, cv.height));
      g.putImageData(px, 0, 0);
      url = cv.toDataURL();
      cache.set(from, url);
    }
    img.classList.add('inked');
    img.src = url;
  });
  return img;
}
