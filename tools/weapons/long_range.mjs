/** Long range weapons. All coordinates: flat, pointing right, grip at (0,0), light from above. */
import { INK, TILT } from './lib.mjs';
import * as C from './colors.mjs';

/** A tube of ink with a colour inside: for wires, legs and hollow frames. */
const rod = (a, d, color, width, ink = 12) => { a.line(d, INK, width + (a.match ? ink * 1.4 : ink)); a.line(d, color, width); };
const FLAME = ['#ff8a2a', '#ff5a22', '#d92c3a'];

/** A shark painted on a rocket: the bazooka's nose and its projectile. */
function sharkNose(a, x, y) {
  a.add(`<g transform="translate(${x} ${y})">`);
  a.part('M-8 -26C30 -32 64 -22 84 0C64 22 30 32 -8 26Z', ['#c4d4ee', '#7d92bd', '#4a5586'], { shade: ['M-12 8C24 14 56 8 90 -4L90 40L-12 40Z'], shadeColor: '#3a3a70', light: ['M6 -19C18 -21 30 -19 40 -15'], lightWidth: 5 });
  a.part('M72 11C52 22 26 27 4 25C10 12 32 6 72 11Z', ['#7a1838', '#a8283e'], { line: 4.5 });
  a.part('M20 10L30 20L37 9L46 19L53 9Z', ['#ffffff', '#f0dfe0'], { line: a.match ? 2 : 3 });
  a.add(`<circle cx="42" cy="-6" r="8" fill="#fff" stroke="${INK}" stroke-width="4"/><circle cx="45" cy="-5" r="3.6" fill="${INK}"/>`);
  a.line('M31 -17L52 -10', INK, 6);
  a.add('</g>');
}

/** The airstrike's bomb, pointing right. */
function bomb(a, x, y, turn, k = 1) {
  a.add(`<g transform="translate(${x} ${y}) rotate(${turn}) scale(${k})">`);
  a.part('M-18 -8L-42 -24L-48 -10L-40 0L-48 10L-42 24L-18 8Z', C.GOLD, { shade: ['M-52 0L-10 0L-10 30L-52 30Z'], shadeColor: C.GOLD_DARK });
  a.part('M-26 0C-22 -20 -4 -26 14 -22C30 -18 40 -8 44 0C40 8 30 18 14 22C-4 26 -22 20 -26 0Z', C.IRON, { shade: ['M-30 4C0 10 24 6 48 -4L48 30L-30 30Z'], shadeColor: C.IRON_DARK, light: ['M-10 -14C-4 -17 2 -17 8 -16'], lightWidth: 5 });
  a.part('M20 -21C32 -16 40 -8 44 0C40 8 32 16 20 21C25 8 25 -8 20 -21Z', C.RED);
  a.add('</g>');
}

function missile(a) {
  a.part('M-62 -66L-108 -118L-66 -114L-8 -74Z', C.NAVY, { shade: ['M-96 -120L-50 -120L4 -70L-30 -64Z'], shadeColor: C.NAVY_DARK });
  a.part('M-72 -64L-96 -58L-96 -18L-72 -12Z', C.IRON, { shade: ['M-100 -34L-68 -34L-68 -8L-100 -8Z'], shadeColor: C.IRON_DARK });
  a.part('M104 -78C150 -74 190 -58 200 -38C190 -18 150 -2 104 2Z', C.PEARL, { shade: ['M98 -26C140 -22 176 -28 204 -42L204 8L98 8Z'], shadeColor: C.PEARL_DARK, light: ['M118 -66C130 -65 140 -62 150 -57'], lightWidth: 6 });
  a.part('M172 -61C188 -54 197 -46 200 -38C197 -30 188 -22 172 -15C179 -30 179 -46 172 -61Z', C.RED);
  a.part('M-72 -66C-20 -84 50 -86 104 -78L104 2C50 10 -20 8 -72 -10Z', C.ORANGE, { shade: ['M-78 -26C-10 -14 60 -14 110 -22L110 14L-78 14Z'], shadeColor: C.ORANGE_DARK, light: ['M-50 -62C-34 -67 -18 -70 0 -72'], lightWidth: 7 });
  a.part('M-56 -72L-38 -76L-38 3L-56 -3Z', C.GOLD, { shade: ['M-60 -26L-34 -26L-34 8L-60 8Z'], shadeColor: C.GOLD_DARK });
  a.part('M-62 -10L-108 40L-66 38L-8 -4Z', C.NAVY, { shade: ['M-108 44L-90 14L-10 -4L-60 44Z'], shadeColor: C.NAVY_DARK });
  // its seeing eye, locked on
  a.group('eye', () => {
    a.glow(66, -40, 48, '#5af0ff', 0.8);
    a.part('M35 -40C35 -58 48 -70 66 -70C84 -70 97 -58 97 -40C97 -22 84 -10 66 -10C48 -10 35 -22 35 -40Z', C.IRON, { line: 5 });
    a.part('M45 -40C45 -52 54 -60 66 -60C78 -60 87 -52 87 -40C87 -28 78 -20 66 -20C54 -20 45 -28 45 -40Z', ['#dcffff', '#5af0ff', '#1fa8d8'], { line: 4.5 });
    a.line('M66 -56L66 -48M66 -32L66 -24M50 -40L58 -40M74 -40L82 -40', INK, 4.5); a.add('<circle cx="66" cy="-40" r="4.5" fill="#d9383a"/>');
  }, 'data-pivot="66,-40"');
  a.line('M38 -76L88 -62', INK, 9);
}

/** A meteor's chunky rock, about 160 wide around (0, 0). Its cracks glow. */
function rock(a) {
  a.part('M-82 -10L-60 -56L-20 -62L8 -84L58 -62L66 -24L86 4L68 48L28 60L4 82L-46 66L-60 28Z', ['#8d7490', '#5b4666', '#3a2c4c'], {
    shade: ['M-90 20L-50 34L-18 22L20 36L46 6L58 -60L100 -60L100 100L-90 100Z'], shadeColor: '#2f2342', light: ['M-68 -12L-51 -45L-17 -50L10 -70L40 -57'], lightColor: '#d9c2d6', lightWidth: 9 });
  // dents
  a.add('<path d="M-46 -22C-42 -36 -22 -38 -16 -26C-14 -14 -36 -6 -46 -22Z" fill="#2f2342"/><path d="M-42 -18C-34 -10 -20 -12 -16 -22" fill="none" stroke="#a88fae" stroke-width="5"/>');
  const cracks = 'M76 4L48 -10L28 8L2 2L-14 26L-52 28M28 8L38 32L26 50M2 2L4 -26L24 -42L20 -72M-14 26L-24 46L-14 68';
  a.line(cracks, '#ff5a1e', 15); a.line(cracks, '#ffae2e', 8.5); a.line(cracks, '#fff3b0', 3.5);
  a.part('M-82 -10L-60 -56L-20 -62L8 -84L58 -62L66 -24L86 4L68 48L28 60L4 82L-46 66L-60 28Z', 'none');
}
/** A meteor falling to the left, wrapped in fire, with its trail streaming out to the right. */
function meteor(a, x, y, k, line = 6) {
  a.add(`<g transform="translate(${x} ${y}) scale(${k})">`);
  a.glow(10, 0, 128, '#ff8a2a', 0.6);
  a.part('M-104 2C-106 -58 -60 -106 4 -104C44 -102 78 -88 128 -106C116 -88 118 -76 130 -68C166 -60 204 -66 254 -86C222 -58 212 -42 220 -26C246 -18 276 -18 316 -24C276 -2 258 14 262 30C240 34 214 34 184 28C196 44 214 56 240 66C190 72 150 70 116 58C112 72 118 84 132 98C96 96 60 104 14 106C-56 106 -102 60 -104 2Z', ['#ff8a2a', '#f2542a', '#c22a34'], {
    line, shade: ['M-110 40C-60 110 60 90 150 40L330 0L330 120L-110 120Z'], shadeColor: '#b3203a' });
  a.add('<path d="M-92 0C-92 -52 -52 -90 4 -90C48 -88 78 -72 106 -78C96 -62 104 -52 122 -46C152 -40 172 -44 196 -52C178 -32 184 -14 206 -6C182 8 172 14 170 18C140 16 110 14 92 22C96 36 84 48 74 74C48 86 30 90 8 90C-50 90 -92 52 -92 0Z" fill="#ffb52e"/><path d="M-84 0C-82 -46 -44 -82 4 -80C40 -78 58 -62 82 -60C78 -44 92 -32 118 -28C100 -12 88 4 84 14C78 40 56 78 8 80C-46 80 -84 46 -84 0Z" fill="#fff0a0"/>');
  rock(a);
  a.add('</g>');
}

export default {
  /** Honey-coloured wood and brass, with a hunter's feathers tied to the barrel. */
  hunting_rifle: {
    meta: { name: 'Hunting Rifle', tier: 'standard', muzzle: '226,-26', size: 0.78 },
    draw(a) {
      a.part('M40 -36L226 -34L226 -17L40 -13Z', C.BLUE_STEEL, { shade: ['M36 -24L230 -25L230 -8L36 -8Z'], shadeColor: C.BLUE_STEEL_DARK, light: ['M176 -30L200 -30'], lightWidth: 4 });
      a.part('M208 -34L214 -52L224 -34Z', C.BRASS);
      a.part('M48 -20C16 -22 -4 -18 -22 -6L-104 -10C-114 -10 -119 -4 -118 5L-110 46C-108 54 -100 57 -92 53L-34 28C-18 22 -6 28 2 26L158 6C168 4 170 -16 158 -18Z', C.HONEY,
        { shade: ['M-124 30L-34 12C-10 4 40 6 172 -8L172 60L-124 60Z'], shadeColor: C.HONEY_DARK, light: ['M-94 -2L-50 0', 'M-12 -10C-4 -13 4 -14 14 -14'], lightWidth: 5 });
      a.part('M-124 -14L-104 -13L-95 55L-113 60Z', C.BRASS, { shade: ['M-122 30L-92 26L-92 64L-122 64Z'], shadeColor: C.BRASS_DARK, light: ['M-114 -4L-111 14'], lightWidth: 4 });
      // antlers carved into the stock
      a.detail(() => a.line('M-62 38L-62 26C-74 24 -80 18 -80 8M-62 26C-50 24 -44 18 -44 8M-74 20L-68 10M-50 20L-56 10', '#7a3a3c', 5));
      rod(a, 'M26 14C28 36 56 34 58 10', '#dba53c', 4, 9); a.line('M42 10L38 22', INK, 7);
      a.part('M18 -42L78 -40L78 -14L18 -12Z', C.STEEL, { shade: ['M14 -26L82 -26L82 -8L14 -8Z'], shadeColor: C.STEEL_DARK, light: ['M26 -35L48 -34'], lightWidth: 5 });
      // bolt
      a.group('bolt', () => { rod(a, 'M34 -34L20 -56', '#c4cbe0', 6); a.rivet(18, -62, 11, ['#ffe79a', '#a86a34']); }, 'data-slide="-20,0"');
      for (const x of [104, 144]) a.part(`M${x} -40L${x + 15} -40L${x + 15} 13L${x} 14Z`, C.BRASS, { shade: [`M${x - 4} -14L${x + 20} -14L${x + 20} 20L${x - 4} 20Z`], shadeColor: C.BRASS_DARK, light: [`M${x + 6} -33L${x + 6} -26`], lightWidth: 4 });
      a.detail(() => a.group('charm', () => {
        a.add(`<g transform="translate(151 14) rotate(${-TILT})">`); rod(a, 'M0 -2L0 12', '#8a4a3c', 3, 7);
        a.part('M4 10C22 18 26 44 20 66C6 56 -4 34 4 10Z', ['#ffffff', '#eadfe6', '#b8a4bc'], { line: 5 });
        a.part('M-2 10C-20 22 -26 48 -16 74C2 62 10 36 -2 10Z', C.RED, { line: 5, shade: ['M-2 6L14 30L-16 78Z'], shadeColor: C.RED_DARK });
        a.line('M-5 26L-14 60', '#ffb0a0', 3.5); a.add('</g>');
      }, 'data-pivot="151,14"'));
    },
  },

  /** Night-blue marksman rifle: huge glowing scope, hollow stock, two legs and a net of leaves. */
  sniper: {
    meta: { name: 'Sniper Rifle', tier: 'advanced', muzzle: '252,-20', size: 0.86 },
    draw(a) {
      rod(a, 'M164 -10L146 38M170 -10L192 36', '#8b8fae', 6);
      a.part('M90 -30L206 -30L206 -10L90 -10Z', C.IRON, { shade: ['M86 -19L210 -19L210 -4L86 -4Z'], shadeColor: C.IRON_DARK });
      a.part('M196 -40L246 -40C251 -40 254 -37 254 -32L254 -8C254 -3 251 0 246 0L196 0Z', C.NAVY, { shade: ['M192 -16L258 -16L258 4L192 4Z'], shadeColor: C.NAVY_DARK, light: ['M206 -32L230 -32'], lightWidth: 5 });
      a.detail(() => a.line('M216 -20L236 -20', INK, 6));
      // hollow stock
      a.line('M0 -20L-88 -22L-84 32L-34 6L0 4Z', INK, a.match ? 32 : 29); a.line('M0 -20L-88 -22L-84 32L-34 6L0 4Z', '#3f5488', 15); a.line('M-10 -23L-84 -25', '#a9c0ea', 4);
      a.part('M-112 -34L-90 -34L-84 44L-104 46Z', C.IRON, { shade: ['M-116 10L-80 8L-80 50L-116 50Z'], shadeColor: C.IRON_DARK });
      // grip and magazine
      a.part('M-6 -4L26 -4L16 44C15 48 11 50 7 50L-10 48C-15 47 -17 43 -16 39Z', C.IRON, { shade: ['M10 -8L32 -8L20 56L0 56Z'], shadeColor: C.IRON_DARK });
      a.part('M54 -2L86 -2L90 28L60 30Z', C.IRON, { shade: ['M50 14L94 14L94 36L50 36Z'], shadeColor: C.IRON_DARK });
      a.part('M-14 -36L96 -36C102 -36 105 -33 105 -27L105 -6C105 0 102 3 96 3L-6 3L-20 -10L-20 -30Z', C.NAVY, { shade: ['M-24 -12L110 -14L110 8L-24 8Z'], shadeColor: C.NAVY_DARK, light: ['M2 -29L28 -29'], lightWidth: 5 });
      // scope
      a.part('M14 -52L30 -52L30 -32L14 -32Z', C.IRON); a.part('M66 -52L82 -52L82 -32L66 -32Z', C.IRON);
      a.part('M-26 -90L-4 -84L70 -84L98 -98L98 -44L70 -56L-4 -56L-26 -50Z', C.NAVY, { shade: ['M-30 -66L104 -66L104 -40L-30 -40Z'], shadeColor: C.NAVY_DARK, light: ['M4 -77L40 -77'], lightWidth: 6 });
      a.part('M30 -98L48 -98L48 -84L30 -84Z', C.IRON);
      a.group('lens', () => {
        a.glow(102, -71, 52, '#ff4a4a', a.match ? 0.6 : 0.85);
        a.part('M98 -101C112 -98 116 -86 116 -71C116 -56 112 -44 98 -41C92 -52 92 -90 98 -101Z', ['#ffd0b0', '#ff4a4a', '#b81840'], { line: 5 }); a.line('M101 -88C104 -84 105 -80 105 -76', '#fff', 5);
      }, 'data-pivot="102,-71"');
      // leaves tied around the barrel
      a.group('leaves', () => {
        const leaf = (x, y, r, k = 1) => { a.add(`<g transform="translate(${x} ${y}) rotate(${r}) scale(${k})">`); a.part('M0 0C6 -20 26 -26 44 -16C36 4 18 12 0 0Z', C.GREEN, { line: 5, shade: ['M0 0L44 -16L40 10L0 14Z'], shadeColor: C.GREEN_DARK }); a.add('</g>'); };
        // swept back along the barrel, like twigs pushed under a strap
        leaf(146, -10, 142, 1.05); leaf(180, -10, 150, 1.05); leaf(148, -28, -138, 1.1); leaf(184, -28, -146, 1.1);
        a.part('M176 -36L190 -36L190 -4L176 -4Z', ['#d6a878', '#a8643c', '#744038'], { line: 5 });
      }, 'data-pivot="134,-18"');
    },
  },

  /** Two pearl-white rails with lightning between them, powered by raw crystal held together with tape. */
  railgun: {
    meta: { name: 'Railgun', tier: 'epic', muzzle: '250,-26', size: 0.82 },
    draw(a) {
      a.group('beam', () => {
        a.glow(182, -26, 74, '#5af0ff', a.match ? 0.6 : 0.95);
        const bolt = 'M74 -26L104 -34L122 -18L150 -34L172 -18L200 -33L220 -20L250 -26';
        a.line(bolt, '#1f8fd8', 13); a.line(bolt, '#7cf4ff', 8); a.line(bolt, '#ffffff', 3.5);
      }, 'data-pivot="80,-26"');
      // stock
      a.part('M-10 -44L-70 -50L-104 -38L-108 22L-84 34L-60 4L-6 2Z', C.PEARL, { shade: ['M-114 -8L-60 -14L0 -16L0 40L-114 40Z'], shadeColor: C.PEARL_DARK, light: ['M-88 -36L-66 -41'], lightWidth: 6 });
      a.part('M-112 -42L-94 -46L-88 34L-110 30Z', C.GOLD, { shade: ['M-116 -4L-84 -6L-84 40L-116 40Z'], shadeColor: C.GOLD_DARK });
      a.part('M-6 -6L26 -6L16 42C15 46 11 48 7 48L-10 46C-15 45 -17 41 -16 37Z', C.VIOLET, { shade: ['M10 -10L32 -10L20 54L0 54Z'], shadeColor: C.VIOLET_DARK });
      // the rails
      a.part('M64 -74L226 -62L254 -46L240 -40L64 -40Z', C.PEARL, { shade: ['M60 -52L258 -50L258 -34L60 -34Z'], shadeColor: C.PEARL_DARK, light: ['M118 -62L150 -60'], lightWidth: 5 });
      a.part('M64 -12L240 -12L254 -6L226 10L64 22Z', C.PEARL, { shade: ['M60 4L258 -2L258 28L60 28Z'], shadeColor: C.PEARL_DARK });
      for (const x of [98, 172]) { a.part(`M${x} -78L${x + 20} -77L${x + 20} -36L${x} -36Z`, C.GOLD, { shade: [`M${x + 11} -84L${x + 26} -84L${x + 26} -30L${x + 11} -30Z`], shadeColor: C.GOLD_DARK }); a.part(`M${x} -16L${x + 20} -16L${x + 20} 24L${x} 26Z`, C.GOLD, { shade: [`M${x + 11} -20L${x + 26} -20L${x + 26} 30L${x + 11} 30Z`], shadeColor: C.GOLD_DARK }); }
      // crystals growing out of the top
      a.group('crystal', () => {
        a.glow(30, -84, 52, '#5af0ff', a.match ? 0.6 : 0.9);
        a.part('M-10 -58L-18 -88L-2 -102L16 -58Z', ['#e6ffff', '#5ad8ff', '#2f74d8'], { shade: ['M0 -106L22 -56L2 -56Z'], shadeColor: '#2a62cc' });
        a.part('M44 -58L58 -98L76 -84L68 -58Z', ['#e6ffff', '#5ad8ff', '#2f74d8'], { shade: ['M66 -100L82 -84L74 -52L60 -52Z'], shadeColor: '#2a62cc' });
        a.part('M10 -58L14 -108L32 -128L48 -106L48 -58Z', ['#f2ffff', '#7ce8ff', '#2f86e0'], { shade: ['M32 -132L56 -106L56 -50L34 -50Z'], shadeColor: '#2f74d8', light: ['M22 -100L21 -84'], lightWidth: 6 });
        a.part('M6 -88L54 -96L54 -80L7 -72Z', ['#fffaf0', '#e2cdbd'], { line: 4.5 });
      });
      a.part('M-14 -64L64 -76C74 -76 80 -70 80 -60L80 8C80 18 74 24 64 24L-2 8L-18 -8L-20 -52Z', C.PEARL, { shade: ['M-24 -18L84 -22L84 28L-24 28Z'], shadeColor: C.PEARL_DARK, light: ['M0 -54L26 -58'], lightWidth: 7 });
      a.group('core', () => { a.part('M14 -26L28 -44L52 -44L64 -26L52 -8L28 -8Z', C.GOLD, { line: 5 }); a.part('M26 -26L34 -36L46 -36L53 -26L46 -16L34 -16Z', ['#ffffff', '#7cf4ff', '#1fa8d8'], { line: 4.5 }); }, 'data-pivot="40,-26"');
    },
  },

  /** A fat amber bottle with a chilli on the label and a burning polka-dot rag. */
  molotov: {
    meta: { name: 'Molotov Cocktail', tier: 'advanced', muzzle: '130,0', size: 0.52, thrown: true },
    draw(a) {
      const flame = () => {
        a.glow(0, -34, 62, '#ff9a2a', a.match ? 0.5 : 0.9);
        a.part('M-6 6C-34 0 -36 -28 -22 -46C-20 -38 -16 -34 -10 -34C-16 -56 -4 -76 14 -86C12 -72 18 -66 26 -58C30 -64 30 -68 29 -74C44 -56 46 -30 34 -12C28 0 12 8 -6 6Z', FLAME, { shade: [] });
        a.add('<path d="M-2 2C-20 -4 -20 -22 -10 -32C-8 -26 -4 -24 0 -24C-2 -38 4 -48 12 -54C12 -44 26 -38 24 -20C22 -6 12 4 -2 2Z" fill="#ffb52e"/><path d="M2 0C-8 -4 -8 -14 0 -22C4 -18 14 -16 12 -8C11 -2 7 1 2 0Z" fill="#fff3b0"/>');
      };
      a.group('flame', () => { a.add(`<g transform="translate(124 0) rotate(${a.match ? 70 : -TILT})">`); flame(); a.add('</g>'); }, 'data-pivot="124,0"');
      // bandana rag
      a.part('M90 -15L116 -22L136 -12L130 2L138 16L112 22L90 15Z', C.RED, { shade: ['M86 4L142 2L142 28L86 28Z'], shadeColor: C.RED_DARK });
      a.add('<circle cx="116" cy="-8" r="4.5" fill="#fff"/><circle cx="120" cy="10" r="4.5" fill="#ffd8d0"/>');
      // bottle
      a.part('M-70 0C-70 -44 -44 -62 -8 -62C26 -62 38 -28 66 -20L96 -18L96 18L66 20C38 28 26 62 -8 62C-44 62 -70 44 -70 0Z', ['#ffd27a', '#c8702a', '#7a3434'], { shade: ['M-76 16C-30 34 20 30 50 10L100 6L100 70L-76 70Z'], shadeColor: '#642840' });
      a.group('fuel', () => {
        a.add('<path d="M-60 2C-58 -8 -50 -12 -40 -8C-20 0 0 -14 26 -8C34 -6 38 0 36 8C28 36 12 52 -8 52C-38 52 -58 36 -60 2Z" fill="#ff8a1a"/><path d="M-50 8C-30 16 0 0 28 6C18 28 6 40 -10 40C-32 40 -46 28 -50 8Z" fill="#ffc83a"/>');
        a.detail(() => a.add('<circle cx="-34" cy="22" r="5" fill="#fff3b0"/><circle cx="8" cy="16" r="4" fill="#fff3b0"/>'));
      });
      a.line('M-50 -26C-44 -40 -32 -48 -18 -50', '#fff', 8); a.line('M44 -18L62 -12', '#ffe9c0', 6);
      a.part('M88 -24L104 -24L104 24L88 24Z', C.BRASS, { shade: ['M84 2L108 2L108 30L84 30Z'], shadeColor: C.BRASS_DARK });
      // label
      a.detail(() => a.group('label', () => {
        a.part('M-40 -30L14 -34L18 26L-38 30Z', ['#fffaf0', '#f0dcc0', '#d2ae9c'], { line: 5 });
        a.part('M-2 -12C6 6 -8 20 -28 18C-18 12 -20 -2 -16 -10C-12 -17 -5 -18 -2 -12Z', C.RED, { line: 4 }); a.line('M-8 -15L-2 -25', '#3f7d4c', 6);
      }));
    },
  },

  /** A welded green stovepipe. The rocket inside has a shark's face and is already grinning out of the tube. */
  bazooka: {
    meta: { name: 'Bazooka', tier: 'basic', muzzle: '158,-44', size: 0.78 },
    draw(a, empty) {
      if (!empty) sharkNose(a, 152, -44);
      a.part('M-92 -70L-128 -88L-128 0L-92 -18Z', C.STEEL, { shade: ['M-132 -34L-88 -36L-88 6L-132 6Z'], shadeColor: C.STEEL_DARK, light: ['M-118 -74L-118 -58'], lightWidth: 6 });
      // grips
      a.part('M-14 -20L18 -20L14 40C14 45 10 48 5 48L-8 48C-13 48 -16 45 -16 40Z', C.WOOD, { shade: ['M4 -24L24 -24L20 54L0 54Z'], shadeColor: C.WOOD_DARK });
      a.part('M-18 2L18 0L16 24L-18 26Z', ['#fffaf0', '#ead8c4', '#bfa2a8'], { line: 5 });
      a.part('M84 -20L110 -20L106 30C106 34 103 36 99 36L93 36C89 36 86 34 86 30Z', C.WOOD, { shade: ['M98 -24L114 -24L110 42L96 42Z'], shadeColor: C.WOOD_DARK });
      rod(a, 'M18 0C30 16 48 10 48 -14', '#8b8fae', 4, 9);
      // tube
      a.part('M-96 -74L146 -74L146 -14L-96 -14Z', C.GREEN, { shade: ['M-100 -36L150 -36L150 -8L-100 -8Z'], shadeColor: C.GREEN_DARK, light: ['M-66 -62L-20 -62', 'M-6 -62L4 -62'], lightWidth: 8 });
      a.part('M138 -84L160 -84L160 -4L138 -4Z', C.STEEL, { shade: ['M134 -34L164 -34L164 2L134 2Z'], shadeColor: C.STEEL_DARK, light: ['M147 -74L147 -58'], lightWidth: 5 });
      a.part('M-84 -78L-64 -78L-64 -10L-84 -10Z', C.GOLD, { shade: ['M-88 -36L-60 -36L-60 -4L-88 -4Z'], shadeColor: C.GOLD_DARK });
      // patch riveted over a hole
      a.part('M58 -66L114 -62L110 -24L54 -28Z', ['#d6a878', '#a8643c', '#744038'], { line: 5 });
      a.detail(() => { a.rivet(66, -56, 5, ['#eef2fb', '#8a90b4']); a.rivet(102, -34, 5, ['#eef2fb', '#8a90b4']); });
      // sight
      a.part('M20 -76L24 -106L46 -106L50 -76Z', C.IRON, { shade: ['M36 -110L54 -110L54 -72L36 -72Z'], shadeColor: C.IRON_DARK });
    },
    reloads: true,
    shot: { length: 38, draw(a) {
      a.part('M-46 -18L-78 -36L-78 -10L-66 0L-78 10L-78 36L-46 18Z', C.RED, { shade: ['M-82 0L-40 0L-40 40L-82 40Z'], shadeColor: C.RED_DARK });
      a.part('M-56 -24L10 -26L10 26L-56 24Z', C.GREEN, { shade: ['M-60 6L14 6L14 32L-60 32Z'], shadeColor: C.GREEN_DARK });
      sharkNose(a, 8, 0);
    } },
  },

  /** Golden claws gripping a ball of plasma, fed from a glass tank. */
  plasma_bazooka: {
    meta: { name: 'Plasma Launcher', tier: 'epic', muzzle: '176,-42', size: 0.74 },
    draw(a, empty) {
      a.part('M-14 -16L20 -16L14 40C13 46 9 48 4 48L-10 47C-15 46 -18 42 -17 37Z', C.IRON, { shade: ['M6 -20L26 -20L20 54L0 54Z'], shadeColor: C.IRON_DARK });
      rod(a, 'M20 -4C28 16 50 10 50 -12', '#f2a933', 4, 9);
      // glass tank
      a.group('tank', () => {
        a.glow(-62, -42, 76, '#ff5ae0', a.match ? 0.5 : 0.75);
        a.part('M-108 -42C-108 -72 -88 -90 -60 -90C-32 -90 -12 -72 -12 -42C-12 -12 -32 6 -60 6C-88 6 -108 -12 -108 -42Z', ['#ffd0ff', '#e05aff', '#7a28c0'], { shade: ['M-114 -30C-80 -12 -40 -14 -18 -40L-6 -40L-6 14L-114 14Z'], shadeColor: '#6a20ae', light: ['M-94 -56C-90 -68 -82 -74 -72 -77'], lightWidth: 9 });
        a.add('<path d="M-80 -30C-74 -48 -60 -34 -52 -46C-46 -56 -34 -52 -34 -40C-34 -22 -50 -14 -62 -16C-72 -16 -82 -22 -80 -30Z" fill="#ffe6ff"/>');
      }, 'data-pivot="-60,-42"');
      a.part('M-122 -56L-100 -60L-100 -24L-122 -28Z', C.GOLD, { shade: ['M-126 -40L-96 -40L-96 -18L-126 -18Z'], shadeColor: C.GOLD_DARK });
      // the ball between the claws
      if (!empty) a.group('ball', () => {
        a.glow(158, -42, 78, '#ff5ae0', a.match ? 0.6 : 0.95);
        a.part('M122 -42C122 -64 136 -76 156 -76C176 -76 190 -64 190 -42C190 -20 176 -8 156 -8C136 -8 122 -20 122 -42Z', ['#ffe6ff', '#ff6af0', '#a82ae0'], { shade: ['M118 -30C140 -14 172 -22 184 -56L198 -56L198 0L118 0Z'], shadeColor: '#8a24cc' });
        a.add('<path d="M138 -46C140 -58 150 -64 160 -62C152 -56 160 -48 168 -50C166 -36 146 -30 138 -46Z" fill="#fff"/>');
      }, 'data-pivot="156,-42"');
      const claw = [['M76 -60C88 -108 150 -124 210 -88C182 -90 158 -86 142 -68L100 -50Z', 1], ['M76 -24C88 24 150 40 210 4C182 6 158 2 142 -16L100 -34Z', 0]];
      for (const [d, top] of claw) a.part(d, C.GOLD, { shade: [top ? 'M96 -62C120 -96 160 -100 214 -90L214 -40L90 -40Z' : 'M86 6C120 26 170 24 214 2L214 44L86 44Z'], shadeColor: C.GOLD_DARK, light: [top ? 'M104 -86C114 -95 124 -99 136 -101' : 'M98 -18C104 -10 110 -4 118 0'], lightWidth: 6 });
      a.part('M-20 -78L74 -78C82 -78 86 -74 86 -66L86 -18C86 -10 82 -6 74 -6L-20 -6Z', C.VIOLET, { shade: ['M-24 -34L90 -36L90 0L-24 0Z'], shadeColor: C.VIOLET_DARK, light: ['M2 -66L30 -66'], lightWidth: 8 });
      a.part('M-26 -84L-8 -84L-8 0L-26 0Z', C.GOLD, { shade: ['M-30 -36L-4 -36L-4 6L-30 6Z'], shadeColor: C.GOLD_DARK });
      a.part('M72 -86L92 -86L92 2L72 2Z', C.GOLD, { shade: ['M68 -36L96 -36L96 8L68 8Z'], shadeColor: C.GOLD_DARK });
      // a cheerful sticker
      a.detail(() => a.group('sticker', () => { a.part('M12 -40C12 -52 20 -60 32 -60C44 -60 52 -52 52 -40C52 -28 44 -20 32 -20C20 -20 12 -28 12 -40Z', ['#fff08a', '#ffc82e'], { line: 5 }); a.line('M25 -46L25 -43M39 -46L39 -43', INK, 6); a.line('M22 -35C27 -28 37 -28 42 -35', INK, 4.5); }));
    },
    reloads: true,
    shot: { length: 27, draw(a) {
      a.glow(0, 0, 60, '#ff5ae0', 0.8);
      a.part('M34 0C34 22 18 34 0 34C-18 34 -30 26 -40 22C-36 16 -44 12 -62 8C-50 2 -52 -2 -66 -10C-46 -12 -42 -18 -44 -26C-30 -24 -20 -34 0 -34C18 -34 34 -22 34 0Z', ['#ffe6ff', '#ff6af0', '#a82ae0'], { shade: ['M-40 14C0 26 24 14 28 -14L44 -14L44 44L-40 44Z'], shadeColor: '#8a24cc' });
      a.add('<path d="M-14 -4C-12 -18 4 -24 14 -18C4 -14 10 -4 20 -4C14 12 -10 12 -14 -4Z" fill="#fff"/>');
    } },
  },

  /** A chubby orange missile with a glowing seeker eye, an angry brow and a plaster on its belly. */
  homing_missile: {
    meta: { name: 'Homing Missile', tier: 'epic', muzzle: '200,-38', size: 0.66, thrown: true },
    draw(a) {
      a.detail(() => a.group('flame', () => {
        a.glow(-124, -38, 60, '#ff9a2a', 0.85);
        a.part('M-92 -58C-120 -72 -132 -60 -166 -66C-154 -54 -158 -46 -184 -38C-158 -30 -154 -22 -166 -10C-132 -16 -120 -4 -92 -18Z', FLAME, { dir: [1, 0, 0, 0] });
        a.add('<path d="M-94 -50C-114 -58 -122 -50 -142 -50C-136 -42 -140 -38 -152 -38C-140 -36 -136 -32 -142 -26C-122 -26 -114 -18 -94 -26Z" fill="#ffc83a"/>');
      }, 'data-pivot="-94,-38"'));
      a.group('beacon', () => { a.glow(20, -120, 34, '#ff4a4a', 0.9); rod(a, 'M6 -78L18 -110', '#c4cbe0', 5, 10); a.rivet(20, -118, 11, ['#ffc0a8', '#d9283a']); }, 'data-pivot="20,-118"');
      missile(a);
      a.detail(() => a.group('plaster', () => { a.add('<g transform="translate(-6 -22) rotate(-28)">'); a.part('M-24 -10L24 -10C30 -10 30 10 24 10L-24 10C-30 10 -30 -10 -24 -10Z', ['#ffe2c4', '#e6ae8c'], { line: 5 }); a.line('M-7 -5L-7 5M7 -5L7 5', '#b8705c', 4.5); a.add('</g>'); }));
    },
    shot: { length: 44, draw(a) { missile(a); } },
  },

  /** A little red bomber with golden trim. Held like a toy plane, until it takes off. */
  airstrike: {
    meta: { name: 'Airstrike', tier: 'epic', muzzle: '170,-46', size: 0.72, thrown: true },
    draw(a) {
      // bombs drop straight down on screen
      a.detail(() => a.group('bombs', () => { for (const [x, y, k] of [[6, 58, 0.92], [92, 60, 0.92]]) bomb(a, x, y, 90 - TILT, k); }));
      a.part('M-92 -48L-128 -112C-112 -120 -92 -116 -84 -108L-42 -62Z', C.GOLD, { shade: ['M-104 -122L-80 -118L-30 -60L-62 -50Z'], shadeColor: C.GOLD_DARK });
      a.part('M-84 -46L-124 -40L-126 -22L-70 -26Z', C.GOLD, { shade: ['M-130 -30L-66 -34L-66 -16L-130 -16Z'], shadeColor: C.GOLD_DARK });
      // propeller
      a.group('prop', () => {
        a.part('M160 -52C150 -80 152 -108 166 -118C180 -108 180 -80 170 -52Z', C.GOLD, { shade: ['M166 -122L186 -122L176 -48L166 -48Z'], shadeColor: C.GOLD_DARK });
        a.part('M160 -44C150 -16 152 12 166 22C180 12 180 -16 170 -44Z', C.GOLD, { shade: ['M166 -40L186 -40L180 26L166 26Z'], shadeColor: C.GOLD_DARK });
      }, 'data-pivot="165,-48"');
      // cockpit
      a.group('cockpit', () => { a.glow(66, -96, 46, '#5af0ff', a.match ? 0.5 : 0.8); a.part('M28 -78C30 -106 52 -118 72 -116C92 -114 104 -98 106 -78Z', ['#e6ffff', '#6adcff', '#2f86d8'], { shade: ['M84 -120L112 -100L112 -72L76 -72Z'], shadeColor: '#2a62cc', light: ['M42 -88C44 -98 50 -104 58 -106'], lightWidth: 7 }); });
      a.part('M-100 -50C-70 -70 10 -92 100 -84C136 -80 158 -66 158 -48C158 -26 132 -10 90 -8C20 -4 -60 -14 -100 -34C-108 -38 -108 -46 -100 -50Z', C.RED, { shade: ['M-110 -40C-20 -26 90 -28 164 -54L164 4L-110 4Z'], shadeColor: C.RED_DARK, light: ['M-20 -68C-4 -72 10 -74 26 -75'], lightWidth: 7 });
      a.part('M118 -82C142 -76 160 -64 160 -48C160 -30 142 -16 118 -11C126 -34 126 -60 118 -82Z', C.GOLD, { shade: ['M112 -34L164 -48L164 -4L112 -4Z'], shadeColor: C.GOLD_DARK, light: ['M133 -68C138 -64 141 -61 143 -57'], lightWidth: 5 });
      a.rivet(166, -48, 11, ['#ffe27a', '#c06a34']);
      // wing with a star
      a.part('M66 -50L-2 -48C-18 -30 -34 -6 -36 12C-36 20 -30 24 -22 23L14 18C24 16 30 10 36 0Z', ['#ff8a72', '#dc3a42', '#a02450'], { shade: ['M70 -46L40 6L-10 32L-40 28L0 8C24 -6 44 -26 52 -54Z'], shadeColor: C.RED_DARK });
      a.part('M12 -34L17 -22L29 -21L20 -13L23 -1L12 -8L1 -1L4 -13L-5 -21L7 -22Z', C.GOLD, { line: a.match ? 2.6 : 4 });
    },
    shot: { length: 30, draw(a) { bomb(a, 0, 0, 0); } },
  },

  /** A big burning rock with two smaller ones behind it. In a match a single one is held up in the paw, on fire. */
  meteor_shower: {
    meta: { name: 'Meteor Shower', tier: 'epic', muzzle: '70,-50', size: 0.5, thrown: true, level: true },
    draw(a) {
      if (a.match) {
        a.group('flame', () => {
          a.glow(0, -100, 150, '#ff8a2a', 0.5);
          a.part('M-98 -44C-112 -92 -96 -128 -112 -166C-90 -158 -76 -146 -68 -130C-60 -168 -30 -196 -20 -238C10 -212 18 -184 20 -156C34 -166 42 -182 42 -200C74 -172 70 -140 74 -120C88 -126 98 -136 104 -150C118 -104 108 -84 98 -40C90 20 44 48 0 48C-46 48 -88 16 -98 -44Z', ['#ff8a2a', '#f2542a', '#c22a34']);
          a.add('<path d="M-84 -44C-92 -80 -84 -100 -84 -120C-70 -110 -60 -100 -56 -92C-46 -130 -22 -150 -12 -186C6 -160 8 -136 8 -112C24 -118 34 -132 38 -144C54 -122 54 -104 56 -84C68 -88 78 -96 84 -104C92 -80 88 -60 84 -40C78 10 40 36 0 36C-40 36 -76 8 -84 -44Z" fill="#ffc23a"/>');
        }, 'data-pivot="0,-50"');
        a.add('<g transform="translate(0 -44)">'); rock(a); a.add('</g>');
        return;
      }
      a.group('small2', () => meteor(a, 168, 124, 0.38, 15), 'data-pivot="168,124"');
      a.group('small1', () => meteor(a, 142, -150, 0.42, 13), 'data-pivot="142,-150"');
      a.group('big', () => meteor(a, -40, 0, 1.06, 6), 'data-pivot="-40,0"');
    },
    shot: { length: 46, draw(a) { rock(a); } },
  },
};
