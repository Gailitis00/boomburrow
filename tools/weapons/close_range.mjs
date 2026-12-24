/** Close range weapons. All coordinates: flat, pointing right, grip at (0,0), light from above. */
import { INK, TILT } from './lib.mjs';

const TEAL = ['#5fe0cf', '#1fa39c', '#11687c'], TEAL_DARK = '#1d4a72';
const GOLD = ['#ffe27a', '#f2a933', '#c06a34'], GOLD_DARK = '#a04c3c';
const RED = ['#ff6a52', '#d2323c', '#94204a'], RED_DARK = '#74184a';
const STEEL = ['#eef2fb', '#a9b3cf', '#6c6f9a'], STEEL_DARK = '#565483';
const BRASS = ['#ffe79a', '#dba53c', '#94603a'], BRASS_DARK = '#7c4438';
const OLIVE = ['#a9b45c', '#6f7f3c', '#465a38'], OLIVE_DARK = '#34453c';
const WOOD = ['#9a5a3c', '#6d3a34', '#47243a'], WOOD_DARK = '#3a1c36';
const BLUE_STEEL = ['#b4c6e4', '#6d83b4', '#464f86'], BLUE_STEEL_DARK = '#3a3a70';
const IRON = ['#8b8fae', '#5a5a80', '#3c3a60'], IRON_DARK = '#322c52';

export default {
  /** A giant open-end wrench: steel head, chipped red handle, blue tape and a key tag. */
  wrench: {
    meta: { name: 'Trusty Wrench', tier: 'basic', tip: '196,0' },
    draw(a) {
      // ring at the end
      a.line('M-62 0A17 17 0 1 1 -96 0A17 17 0 1 1 -62 0Z', INK, a.match ? 23 : 19); a.line('M-62 0A17 17 0 1 1 -96 0A17 17 0 1 1 -62 0Z', '#c4cbe0', 7);
      // red handle
      a.part('M-58 -19C-66 -19 -70 -12 -70 0C-70 12 -66 19 -58 19L96 25L96 -25Z', RED, { shade: ['M-74 7L100 9L100 30L-74 30Z'], shadeColor: RED_DARK, light: ['M34 -14L74 -16'], lightWidth: 6 });
      // chipped paint: bare steel shows through
      a.part('M44 26L49 13L58 17L65 7L75 13L80 27Z', ['#c4cbe0', '#8a90b4'], { line: a.match ? 2.4 : 4 });
      a.detail(() => a.part('M-50 -21L-46 -11L-39 -14L-34 -21Z', ['#e6ebf7', '#a9b3cf'], { line: 4 }));
      // blue grip tape
      a.part('M-40 -23C-16 -26 12 -26 34 -23L36 23C12 27 -16 27 -40 23Z', ['#7cc4ff', '#3a7fd6', '#2b4a9c'], { shade: ['M-46 9L42 9L42 32L-46 32Z'], shadeColor: '#263a80', light: ['M-32 -16L-24 -17'], lightWidth: 5 });
      a.detail(() => a.line('M-14 -23L-22 23M14 -23L6 23', '#1f3274', 5));
      // steel head with an empty jaw
      a.part('M86 -24C94 -52 112 -82 148 -88C176 -92 204 -84 224 -64L214 -30L172 -30C160 -22 160 22 172 30L214 30L224 64C204 84 176 92 148 88C112 82 94 52 86 24Z', STEEL,
        { shade: ['M80 34C120 52 130 40 160 34L230 36L230 100L80 100Z'], shadeColor: STEEL_DARK, light: ['M114 -56C124 -70 136 -76 150 -77', 'M176 -77C186 -76 194 -73 202 -68'], lightWidth: 8 });
      // dents and rivets
      a.detail(() => { a.line('M176 64C184 70 194 70 202 64', '#3f3d6c', 5); a.line('M130 -58C136 -52 144 -52 150 -58', '#7c80aa', 5); });
      for (const y of [-12, 12]) a.rivet(93, y, a.match ? 7 : 6, ['#e6ebf7', '#7c80aa']);
      // stamped size
      a.detail(() => { const xxl = 'M109 -15L120 13M120 -15L109 13M127 -15L138 13M138 -15L127 13M145 -15L145 13L153 13'; a.add('<g transform="translate(0 2)">'); a.line(xxl, '#ffffff', 6); a.add('</g>'); a.line(xxl, '#3f3d6c', 6); });
      // key tag: hangs straight down on screen
      a.detail(() => a.group('tag', () => {
        a.add(`<g transform="translate(-92 8) rotate(${-TILT})">`);
        a.line('M0 0L2 16', INK, 10); a.line('M0 0L2 16', '#c4cbe0', 4);
        a.part('M-12 14L16 14L30 28L30 68C30 72 27 75 23 75L-19 75C-23 75 -26 72 -26 68L-26 28Z', ['#fff08a', '#ffcf2e', '#f0a020'], { line: 5, shade: ['M18 8L36 24L36 80L-32 80L-32 66L20 64Z'], shadeColor: '#d98a22' });
        a.line('M-10 36L-13 61M0 36L-3 61M-17 44L5 44M-18 53L4 53', INK, 4); a.line('M12 42L18 37L18 61', INK, 5.5);
        a.add('</g>');
      }, 'data-pivot="-92,8"'));
    },
  },

  /** Army pump shotgun: olive metal, notched dark wood stock with spare shells, ribbed pump and a sling. */
  shotgun: {
    meta: { name: 'Combat Shotgun', tier: 'basic', muzzle: '206,-30', size: 0.78 },
    draw(a) {
      // sling strap, hanging loose under the gun
      a.group('sling', () => { const d = 'M-88 34C-60 88 70 82 158 -8'; a.line(d, INK, a.match ? 25 : 23); a.line(d, '#c99a5c', 11); a.detail(() => a.line('M-74 50C-56 66 -30 70 -4 67', '#f0cc8a', 4)); }, 'data-pivot="158,-8"');
      // stock
      a.part('M22 -36C-4 -36 -20 -30 -40 -22L-112 -20C-118 -20 -121 -16 -121 -10L-116 42C-115 49 -110 52 -104 50L-44 30C-30 26 -24 26 -18 34L-12 44C-6 50 10 46 12 38L16 8L26 4Z', WOOD,
        { shade: ['M-126 26L-40 10C-16 6 0 6 28 -8L28 60L-126 60Z'], shadeColor: WOOD_DARK, light: ['M-34 -16C-24 -21 -14 -25 -2 -27'], lightWidth: 5 });
      a.part('M-126 -24L-108 -24L-102 53L-119 55Z', ['#6b5a72', '#3c2c4a'], { light: ['M-118 -14L-116 6'], lightWidth: 4 });
      // carved notches, one for every win
      a.detail(() => a.line('M-32 8L-26 20M-20 2L-14 14M-8 -3L-3 8', '#d99a6a', 5));
      // three shells strapped to the stock
      a.group('shells', () => {
        for (const x of [-94, -74, -54]) {
          a.part(`M${x} -34L${x + 15} -34L${x + 16} 24L${x + 1} 24Z`, RED, { line: 5, dir: [0, 0, 1, 0] });
          a.part(`M${x} 14L${x + 17} 14L${x + 17} 28L${x + 1} 28Z`, GOLD, { line: 5 });
        }
        a.part('M-103 -19L-36 -21L-35 -9L-102 -7Z', ['#d9b072', '#a87848'], { line: 5 });
      });
      // trigger and guard
      a.line('M22 4C22 30 54 30 56 4', INK, 14); a.line('M22 4C22 30 54 30 56 4', '#6f7f3c', 4); a.line('M38 4L35 14', INK, 7);
      // magazine tube, barrel, front sight
      a.part('M80 -20L180 -20L180 0L80 0Z', OLIVE, { shade: ['M76 -10L184 -10L184 4L76 4Z'], shadeColor: OLIVE_DARK });
      a.part('M152 -42L163 -62L174 -42Z', GOLD);
      a.part('M80 -45L202 -45L202 -15L80 -15Z', OLIVE, { shade: ['M76 -27L206 -27L206 -10L76 -10Z'], shadeColor: OLIVE_DARK, light: ['M92 -38L128 -38'], lightWidth: 5 });
      a.part('M186 -50L206 -50L206 -10L186 -10Z', ['#8c975a', '#4a5a38'], { shade: ['M182 -26L210 -26L210 -5L182 -5Z'], shadeColor: OLIVE_DARK });
      // ribbed pump
      a.group('pump', () => {
        a.part('M98 -24L160 -24C166 -24 168 -20 168 -14L164 12C163 17 160 19 155 19L104 19C98 19 95 16 95 10L93 -16C93 -21 95 -24 98 -24Z', WOOD, { shade: ['M88 2L172 2L172 26L88 26Z'], shadeColor: WOOD_DARK, light: ['M102 -16L108 -16'], lightWidth: 5 });
        a.line('M115 -15L115 10M131 -15L131 10M147 -15L147 10', INK, a.match ? 7 : 6);
      }, 'data-slide="-26,0"');
      // receiver
      a.part('M18 -50L76 -50C84 -50 88 -46 88 -38L88 -2C88 6 84 9 76 9L22 9L12 -4L12 -40Z', OLIVE, { shade: ['M6 -14L92 -16L92 14L6 14Z'], shadeColor: OLIVE_DARK, light: ['M26 -42L48 -42'], lightWidth: 6 });
      a.part('M44 -34L76 -34L76 -19L44 -19Z', ['#3c2c4a', '#2a1a2e'], { line: 4 });
      a.rivet(28, -14, a.match ? 7 : 6, ['#d6dc92', '#7c8a48']);
    },
  },

  /** Two short barrels cut off by hand, a brass body with an engraved swirl and a taped pistol grip. */
  sawed_off: {
    meta: { name: 'Sawed-Off', tier: 'standard', muzzle: '158,-34', size: 0.52 },
    draw(a) {
      a.detail(() => a.group('smoke', () => a.part('M166 -44C154 -48 157 -66 170 -66C172 -84 196 -85 201 -71C216 -75 226 -58 216 -48C220 -35 205 -28 194 -35C184 -28 169 -31 166 -44Z', ['#ffffff', '#c9bbd6'], { line: 5.5 })));
      // grip
      a.part('M34 -36C10 -36 -8 -26 -16 -8C-24 14 -36 34 -50 48C-56 55 -54 63 -47 67L-20 80C-12 84 -5 82 0 75C12 56 20 36 28 18L44 8Z', ['#c98a4e', '#965636', '#5f3040'], { shade: ['M50 -4C26 2 14 26 2 46C-8 62 -24 66 -56 56L-56 92L50 92Z'], shadeColor: '#542844', light: ['M14 -26C4 -23 -3 -17 -7 -8'], lightWidth: 5 });
      // tape on the grip
      a.part('M-22 6C-6 6 14 14 26 24C22 34 18 44 12 54C-4 42 -22 34 -38 34C-31 25 -26 16 -22 6Z', ['#fffaf0', '#ead8c4', '#bfa2a8'], { shade: ['M14 10L32 22L14 60L-2 48C8 38 12 24 14 10Z'], shadeColor: '#a98a9c' });
      a.detail(() => a.line('M-28 20C-10 21 6 28 19 39', '#8d6478', 5));
      // trigger and guard
      a.line('M34 12C36 40 72 40 74 12', INK, 15); a.line('M34 12C36 40 72 40 74 12', '#dba53c', 5); a.line('M52 10L48 24', INK, 7);
      // two barrels with a jagged cut
      a.group('barrels', () => {
        a.part('M56 -34L158 -34L144 -26L166 -17L146 -10L160 0L56 0Z', ['#9aa2c4', '#6a6f9c', '#484878'], { shade: ['M50 -13L170 -13L170 4L50 4Z'], shadeColor: '#2f2a56' });
        a.part('M56 -68L146 -68L164 -59L144 -51L168 -42L148 -34L56 -34Z', ['#a6aece', '#666c9a', '#444476'], { shade: ['M50 -46L170 -46L170 -30L50 -30Z'], shadeColor: '#37336a', light: ['M76 -58L120 -58'], lightWidth: 6 });
        a.part('M114 -73L130 -73L130 5L114 5Z', BRASS, { shade: ['M108 -24L136 -24L136 9L108 9Z'], shadeColor: BRASS_DARK, light: ['M121 -62L121 -52'], lightWidth: 5 });
      }, 'data-pivot="60,0"');
      // skull sticker
      a.detail(() => a.group('sticker', () => {
        a.add('<g transform="translate(92 -34) rotate(8)">');
        a.part('M-17 -5C-17 -19 -9 -24 1 -24C11 -24 18 -18 18 -5C18 2 15 6 11 8L11 18L-10 18L-10 8C-14 6 -17 2 -17 -5Z', ['#ffffff', '#efe4ee'], { line: 5 });
        a.add(`<path d="M-11 -5C-11 -11 -3 -11 -3 -5C-3 1 -11 1 -11 -5ZM4 -5C4 -11 12 -11 12 -5C12 1 4 1 4 -5Z" fill="${INK}"/>`); a.line('M0 11L0 17', INK, 4);
        a.add('</g>');
      }));
      // brass body
      a.part('M10 -52C16 -66 26 -72 40 -72L62 -72C68 -72 71 -69 71 -63L71 6C71 13 67 16 60 16L30 16C16 14 6 2 4 -14C3 -28 5 -40 10 -52Z', BRASS, { shade: ['M-2 -14C24 -4 50 -10 58 -76L78 -76L78 22L-2 22Z'], shadeColor: BRASS_DARK, light: ['M20 -52C24 -60 30 -63 39 -63'], lightWidth: 7 });
      // engraved swirl
      a.line('M50 -2C28 6 14 -10 20 -27C26 -43 50 -41 51 -25C51 -12 34 -11 34 -22', a.match ? '#6a3434' : '#5f2e34', a.match ? 7 : 6);
      // hammer spur
      a.part('M20 -64C12 -70 6 -80 -6 -80C-4 -68 2 -56 12 -50Z', ['#8088ac', '#3a3866'], { line: 5 });
    },
  },

  /** A sledgehammer as big as its owner: the same flat face on both ends, a rune in the middle, a gem on the pommel. */
  hammer: {
    meta: { name: 'War Hammer', tier: 'advanced', tip: '190,0' },
    draw(a) {
      a.group('gem', () => {
        a.glow(-104, 0, 32, '#5ad0ff', a.match ? 0.6 : 0.9);
        a.part('M-84 -20L-104 -24L-126 0L-104 24L-84 20Z', ['#e6fbff', '#5ad0ff', '#2f74d8'], { shade: ['M-130 0L-80 0L-80 30L-130 30Z'], shadeColor: '#2a5cc4', light: ['M-112 -8L-104 -15'], lightWidth: 5 });
      }, 'data-pivot="-104,0"');
      // handle
      a.part('M-74 -14L112 -14L112 14L-74 14Z', ['#a8683c', '#7c4538', '#58304a'], { shade: ['M-80 4L116 4L116 20L-80 20Z'], shadeColor: '#4a2444', light: ['M56 -7L90 -7'], lightWidth: 5 });
      a.part('M-90 -20L-68 -20L-68 20L-90 20Z', IRON, { shade: ['M-94 5L-64 5L-64 26L-94 26Z'], shadeColor: IRON_DARK });
      // leather wrap
      a.part('M-54 -19C-46 -22 -40 -22 -32 -19C-24 -22 -16 -22 -8 -19C0 -22 8 -22 16 -19C24 -22 32 -22 40 -19L40 19C32 22 24 22 16 19C8 22 0 22 -8 19C-16 22 -24 22 -32 19C-40 22 -46 22 -54 19Z', ['#e0a468', '#b06c44', '#7a4046'], { shade: ['M-60 7L46 7L46 28L-60 28Z'], shadeColor: '#683448' });
      a.line('M-28 -19L-38 19M-4 -19L-14 19M20 -19L10 19', a.match ? INK : '#5a2c40', 6);
      // socket
      a.part('M84 -23L110 -30L110 30L84 23Z', IRON, { shade: ['M80 6L114 6L114 34L80 34Z'], shadeColor: IRON_DARK });
      // head: one heavy block, the same on both ends
      a.part('M106 -74L190 -74L190 74L106 74Z', BLUE_STEEL, { shade: ['M168 -80L196 -80L196 80L100 80L100 54L150 50Z'], shadeColor: BLUE_STEEL_DARK });
      for (const [top, low] of [[-104, -76], [76, 104]]) a.part(`M104 ${top}L192 ${top}C198 ${top} 201 ${top + 4} 201 ${top + 9}L201 ${low - 6}C201 ${low} 198 ${low + 2} 192 ${low + 2}L104 ${low + 2}C98 ${low + 2} 95 ${low} 95 ${low - 6}L95 ${top + 9}C95 ${top + 4} 98 ${top} 104 ${top}Z`, STEEL,
        { shade: [`M170 ${top - 5}L206 ${top - 5}L206 ${low + 8}L160 ${low + 8}Z`], shadeColor: STEEL_DARK, light: [`M108 ${top + 10}L142 ${top + 10}`], lightWidth: 7 });
      // iron bands
      for (const y of [-62, 42]) {
        a.part(`M100 ${y}L196 ${y}L196 ${y + 20}L100 ${y + 20}Z`, IRON, { shade: [`M170 ${y - 5}L200 ${y - 5}L200 ${y + 26}L160 ${y + 26}Z`], shadeColor: IRON_DARK });
        for (const x of [114, 182]) a.rivet(x, y + 10, 6, ['#eef2fb', '#8a90b4']);
      }
      // glowing rune
      a.group('rune', () => {
        a.glow(148, 0, 52, '#5ad0ff', 0.95);
        const rune = 'M124 -17L152 20L175 0L152 -20L124 17';
        a.line(rune, '#1f4fb4', a.match ? 17 : 15); a.line(rune, '#7ce4ff', a.match ? 9 : 8); a.line(rune, '#ffffff', 3);
      }, 'data-pivot="148,0"');
    },
  },

  /** Teal monkey wrench with golden jaws, an iron ball for a counterweight and a lucky boxing glove. */
  heavy_wrench: {
    meta: { name: 'Knockout Wrench', tier: 'epic', tip: '200,-20' },
    draw(a) {
      a.group('glow', () => a.glow(134, -56, 62, '#ffd24a', a.match ? 0.5 : 0.85));
      // counterweight
      a.part('M-74 0C-74 -19 -60 -31 -43 -31C-26 -31 -14 -18 -14 0C-14 19 -27 31 -44 31C-61 31 -74 18 -74 0Z', IRON,
        { shade: ['M-80 12C-50 24 -28 14 -20 -20L0 -20L0 40L-80 40Z'], shadeColor: IRON_DARK, light: ['M-62 -8C-59 -16 -54 -20 -47 -21'], lightWidth: 7 });
      // handle
      a.part('M-20 -14L96 -19L96 19L-20 14Z', TEAL, { shade: ['M-30 5L100 6L100 24L-30 24Z'], shadeColor: TEAL_DARK, light: ['M38 -9L80 -11'], lightWidth: 5 });
      // boxer's hand wrap
      a.part('M-14 -19C-2 -22 18 -22 30 -19C33 -7 33 8 30 19C18 22 -2 22 -14 19C-17 7 -17 -7 -14 -19Z', ['#fffaf0', '#f0dcc0', '#c9a4a4'],
        { shade: ['M-20 9C0 13 20 12 36 7L36 26L-20 26Z'], shadeColor: '#b38a9c' });
      a.detail(() => a.line('M-1 -18L-8 17M15 -19L8 19', '#8d6478', 4));
      // head block with the fixed jaw
      a.part('M78 -24L90 -32L90 -76C90 -82 93 -85 99 -85L108 -85C113 -85 115 -82 115 -77L115 -26L186 -26C192 -26 195 -23 195 -17L195 18C195 25 191 29 184 29L92 29L78 22Z', TEAL,
        { shade: ['M70 9L200 9L200 40L70 40Z', 'M105 -90L122 -90L122 -20L105 -20Z'], shadeColor: TEAL_DARK, light: ['M98 -62L98 -40', 'M172 -16L184 -16'], lightWidth: 5 });
      // moving jaw, hooked over the gap
      a.part('M158 -20L158 -58L140 -68L140 -96C140 -103 144 -106 151 -106C180 -104 200 -90 200 -64L200 -20Z', GOLD,
        { shade: ['M182 -112L210 -112L210 -10L182 -10L185 -62C185 -80 180 -90 170 -100Z', 'M134 -76L164 -62L164 -10L150 -10Z'], shadeColor: GOLD_DARK, light: ['M149 -96C160 -95 168 -91 173 -84'], lightWidth: 6 });
      // golden plate on the fixed jaw
      a.part('M84 -88L121 -88L121 -66L84 -66Z', GOLD, { shade: ['M106 -94L126 -94L126 -60L106 -60Z'], shadeColor: GOLD_DARK, light: ['M92 -80L99 -80'], lightWidth: 5 });
      // charged bolt set into the head
      a.group('core', () => {
        a.part('M108 1L122 -21L158 -21L172 1L158 24L122 24Z', ['#4a2a63', '#2c1845'], { line: 5 });
        a.glow(140, 1, 30, '#ffd24a', 0.9);
        a.part('M146 -20L122 6L137 6L132 24L158 -4L143 -4Z', ['#fffbd0', '#ffd83a', '#ff9a2a'], { line: a.match ? 2.4 : 4 });
      }, 'data-pivot="140,1"');
      // lucky glove: hangs straight down on screen, so it is turned back against the tilt
      a.detail(() => a.group('charm', () => {
        a.add(`<g transform="translate(64 14) rotate(${-TILT})">`);
        a.line('M0 0C3 8 1 14 0 22', INK, 9); a.line('M0 0C3 8 1 14 0 22', '#fff1d8', 3.5);
        a.part('M-9 22L11 22L11 34L-9 34Z', ['#fffaf0', '#dcbcae'], { line: 5 });
        a.part('M-11 34L12 34C22 40 25 51 21 60C17 70 5 73 -6 70C-15 67 -18 58 -16 48C-24 50 -29 44 -26 37C-23 31 -16 31 -11 34Z', RED,
          { line: 5, shade: ['M-20 62C-4 66 12 60 13 36L30 36L30 80L-20 80Z'], shadeColor: RED_DARK, light: ['M-6 44C-7 48 -7 51 -6 54'], lightWidth: 5 });
        a.add('</g>');
      }, 'data-pivot="64,14"'));
    },
  },

  /** A dragon's head with a scaly neck, spitting fire. The stock is its tail. */
  dragon_shotgun: {
    meta: { name: "Dragon's Breath", tier: 'epic', muzzle: '150,-32', size: 0.66 },
    draw(a) {
      a.group('glow', () => a.glow(a.match ? 140 : 176, -32, a.match ? 40 : 74, '#ff9a2a', a.match ? 0.5 : 0.8));
      // in a match the fire only comes out when it shoots: the game draws it then
      a.detail(() => a.group('smoke', () => a.part('M152 -90C141 -94 143 -109 155 -109C158 -122 175 -122 179 -111C192 -113 196 -98 186 -92C177 -86 160 -86 152 -90Z', ['#ffffff', '#cbbcd6'], { line: 5 })));
      a.detail(() => a.group('fire', () => {
        a.part('M138 -40C160 -66 176 -58 188 -78C194 -64 206 -62 226 -66C218 -52 224 -44 240 -36C224 -30 222 -20 226 -6C208 -14 198 -8 190 6C182 -10 158 -10 138 -26Z', ['#ff8a2a', '#ff5a22', '#d92c3a'], { dir: [0, 0, 1, 0] });
        a.add('<path d="M142 -37C164 -52 178 -46 188 -56C194 -46 204 -46 212 -46C206 -38 208 -32 216 -28C204 -26 200 -20 200 -14C188 -20 164 -20 142 -28Z" fill="#ffb52e"/>');
        a.add('<path d="M142 -35C160 -44 174 -42 190 -36C176 -26 160 -26 142 -30Z" fill="#fff3b0"/>');
      }, 'data-pivot="138,-33"'));
      // the stock is a curled tail with a spade tip
      a.part('M-58 -40L-34 -8C-44 -8 -50 -2 -50 8L-68 8C-68 -2 -74 -8 -84 -8Z', GOLD, { shade: ['M-57 -44L-28 -4L-40 14L-58 14Z'], shadeColor: GOLD_DARK });
      a.part('M34 -34C10 -32 -4 -20 -10 0C-15 20 -28 30 -39 24C-47 20 -48 12 -48 2L-70 2C-74 32 -58 54 -34 54C-4 54 10 34 18 14C22 6 30 2 40 2Z', RED,
        { shade: ['M46 -4C24 -6 14 4 6 16C-6 38 -32 46 -52 34L-60 60L46 60Z'], shadeColor: RED_DARK, light: ['M-61 14C-60 22 -58 27 -54 32'], lightWidth: 5 });
      // leather grip
      a.part('M4 -26L25 0C20 16 12 26 2 34L-24 14C-12 4 -6 -14 4 -26Z', ['#a8683c', '#7c4538', '#58304a'], { shade: ['M20 -8L30 0L4 40L-12 26C6 18 14 6 20 -8Z'], shadeColor: '#4a2444' });
      a.detail(() => a.line('M-4 -8L16 12M-12 6L8 24', '#d99a5c', 5));
      // trigger and guard
      a.line('M34 2C34 24 62 24 64 2', INK, 13); a.line('M34 2C34 24 62 24 64 2', '#f2a933', 4);
      // spines
      a.part('M22 -42L30 -68L48 -46Z', GOLD, { shade: ['M34 -70L52 -44L36 -40Z'], shadeColor: GOLD_DARK });
      a.part('M46 -44L58 -74L76 -46Z', GOLD, { shade: ['M61 -76L80 -44L62 -40Z'], shadeColor: GOLD_DARK });
      // neck: the receiver
      a.part('M22 -40C46 -50 76 -52 106 -50L108 8C78 10 48 10 26 2C18 -8 16 -28 22 -40Z', RED,
        { shade: ['M10 -12C46 -6 80 -8 112 -14L112 20L10 20Z'], shadeColor: RED_DARK, light: ['M34 -36C44 -40 52 -41 62 -42'], lightWidth: 6 });
      // golden collar and an ember crystal
      a.part('M76 -52L94 -52L96 9L78 9Z', GOLD, { shade: ['M70 -12L100 -14L100 14L70 14Z'], shadeColor: GOLD_DARK, light: ['M84 -42L85 -28'], lightWidth: 5 });
      a.group('crystal', () => {
        a.glow(50, -21, 30, '#ffb02e', 0.8);
        a.part('M50 -39L64 -21L50 -3L36 -21Z', ['#fff3b0', '#ffa52e', '#f2542a'], { line: a.match ? 3 : 5, shade: ['M50 -44L70 -21L50 4Z'], shadeColor: '#e2502c' });
      });
      // jaws
      a.part('M92 -6C112 -10 132 -14 152 -12C160 -10 163 -3 158 4C142 18 114 22 90 14Z', RED, { shade: ['M88 6C116 12 140 6 166 -8L166 30L88 30Z'], shadeColor: RED_DARK });
      a.part('M134 -9L141 -27L149 -10Z', ['#ffffff', '#f4dcc0'], { line: 5 });
      a.part('M96 -46L146 -42L144 -14L96 -8Z', ['#5a1838', '#2f1234'], { line: 5 });
      a.group('ember', () => a.add('<path d="M112 -32C124 -38 138 -38 146 -38L146 -20C132 -18 120 -18 112 -24Z" fill="#ffb52e"/><path d="M126 -31C134 -34 140 -34 146 -33L146 -25C138 -24 130 -25 126 -28Z" fill="#fff3b0"/>'));
      a.part('M134 -10L141 -28L150 -11Z', ['#ffffff', '#f4dcc0'], { line: 5 });
      // horn, swept back
      a.part('M112 -70C98 -84 80 -90 52 -104C58 -78 74 -60 100 -52Z', GOLD, { shade: ['M50 -100C68 -76 90 -66 116 -66L104 -44L60 -60Z'], shadeColor: GOLD_DARK, light: ['M74 -88C82 -84 88 -81 93 -78'], lightWidth: 5 });
      a.part('M84 -24C80 -46 88 -68 110 -74C124 -77 134 -70 142 -64C150 -72 164 -70 168 -60C171 -52 169 -44 162 -41C142 -38 126 -36 118 -26C110 -14 92 -10 84 -24Z', RED,
        { shade: ['M78 -28C100 -26 108 -34 118 -42C134 -50 156 -48 174 -56L174 -30L120 -16L84 -4Z'], shadeColor: RED_DARK, light: ['M99 -61C104 -66 110 -67 116 -66', 'M150 -62C154 -64 158 -62 160 -59'], lightWidth: 5 });
      // upper fangs, one of them gold
      a.part('M147 -43L163 -44L157 -25Z', GOLD, { line: 5 });
      a.part('M125 -37L138 -41L134 -24Z', ['#ffffff', '#f4dcc0'], { line: 5 });
      // eye under an angry brow
      a.group('eye', () => { a.part('M106 -52C112 -60 124 -60 131 -54C126 -44 112 -43 106 -52Z', ['#fff7a8', '#ffcf2e'], { line: 4.5 }); a.add(`<path d="M119 -57C123 -53 122 -49 119 -47C115 -50 116 -54 119 -57Z" fill="${INK}"/>`); });
      a.line('M100 -60L131 -55', INK, 8);
    },
  },
};
