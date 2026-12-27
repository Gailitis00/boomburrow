/** Special weapons: round and playful. All coordinates: flat, pointing right, grip at (0,0), light from above. */
import { INK, TILT } from './lib.mjs';
import * as C from './colors.mjs';
import { drawBarrel } from './oil_barrel.mjs';

const rod = (a, d, color, width, ink = 12) => { a.line(d, INK, width + (a.match ? ink * 1.4 : ink)); a.line(d, color, width); };
const round = (x, y, r) => `M${x - r} ${y}A${r} ${r} 0 1 1 ${x + r} ${y}A${r} ${r} 0 1 1 ${x - r} ${y}Z`;
/** Move everything drawn inside, so the hand holds a round thing by its edge and not over its face. */
const at = (a, x, y, fn, turn = 0, k = 1) => { a.add(`<g transform="translate(${x} ${y}) rotate(${turn}) scale(${k})">`); fn(); a.add('</g>'); };
/** A ball with a hard shadow and a shine. */
const ball = (a, x, y, r, fill, dark, line = 6) => a.part(round(x, y, r), fill, {
  line, shadeColor: dark, lightWidth: r * 0.14, light: [`M${x - r * 0.62} ${y - r * 0.15}C${x - r * 0.6} ${y - r * 0.45} ${x - r * 0.4} ${y - r * 0.62} ${x - r * 0.15} ${y - r * 0.66}`],
  shade: [`M${x + r * 0.6} ${y - r * 0.95}C${x + r * 0.62} ${y + r * 0.2} ${x - r * 0.1} ${y + r * 0.62} ${x - r} ${y + r * 0.42}L${x - r} ${y + r * 1.2}L${x + r * 1.2} ${y + r * 1.2}L${x + r * 1.2} ${y - r}Z`],
});
const spark = (a, x, y, k = 1) => a.group('spark', () => {
  a.glow(x, y, 40 * k, '#ff9a2a', a.match ? 0.5 : 0.9);
  at(a, x, y, () => { a.part('M0 -30L8 -10L28 -14L14 4L26 22L4 15L-8 30L-10 10L-30 6L-12 -6L-18 -24L-2 -13Z', ['#ff8a2a', '#ff5a22'], { line: 5 }); a.add('<path d="M0 -15L5 -4L15 -4L7 4L10 13L0 8L-9 11L-7 2L-14 -3L-5 -5Z" fill="#fff3b0"/>'); }, 0, k);
}, `data-pivot="${x},${y}"`);
/** A chunky lightning bolt, pointing down from its top. */
const BOLT = 'M-4 -40L26 -40L12 -10L30 -10L-14 46L-4 6L-24 6Z';

function clusterBomb(a, x, y, r) {
  ball(a, x, y, r, C.IRON, C.IRON_DARK);
  a.add(`<circle cx="${x + r * 0.25}" cy="${y + r * 0.05}" r="${r * 0.3}" fill="#ff7a3a"/>`);
}
function shardArm(a, turn, len = 92) {
  at(a, 0, 0, () => {
    a.part(`M-13 -20L-17 -${len - 26}L0 -${len}L17 -${len - 26}L13 -20Z`, C.ICE, { shade: [`M2 -${len + 4}L22 -${len - 26}L18 -10L2 -10Z`], shadeColor: C.ICE_DARK });
    a.part('M-9 -46L-40 -70L-34 -44L-9 -28Z', C.ICE, { line: 5 }); a.part('M9 -46L40 -70L34 -44L9 -28Z', ['#9be6ff', '#4a9ee0'], { line: 5 });
  }, turn);
}

export default {
  /** Three red sticks taped to a ringing alarm clock. */
  dynamite: {
    meta: { name: 'Dynamite', tier: 'standard', tip: '96,0', size: 0.5, thrown: true, level: true },
    draw(a) {
      at(a, 34, -28, () => {
        rod(a, 'M62 -24C92 -30 84 -62 110 -62', '#e8d2a8', 7);
        spark(a, 116, -64, 1.05);
        for (const y of [-34, 34, 0]) {
          a.part(`M-88 ${y - 21}L78 ${y - 21}C86 ${y - 21} 88 ${y - 14} 88 ${y}C88 ${y + 14} 86 ${y + 21} 78 ${y + 21}L-88 ${y + 21}C-95 ${y + 14} -95 ${y - 14} -88 ${y - 21}Z`, C.RED, { shade: [`M-100 ${y + 5}L92 ${y + 5}L92 ${y + 26}L-100 ${y + 26}Z`], shadeColor: C.RED_DARK, light: [`M-74 ${y - 12}L-48 ${y - 12}`, `M58 ${y - 12}L70 ${y - 12}`], lightWidth: 6 });
          a.part(`M76 ${y - 21}C90 ${y - 21} 90 ${y + 21} 76 ${y + 21}C68 ${y + 14} 68 ${y - 14} 76 ${y - 21}Z`, ['#ffe2c4', '#e0a888'], { line: 5 });
        }
        a.part('M-50 -59L-26 -59L-26 59L-50 59Z', C.STEEL, { shade: ['M-54 14L-22 14L-22 64L-54 64Z'], shadeColor: C.STEEL_DARK });
        // the clock
        a.group('clock', () => {
          for (const s of [-1, 1]) at(a, 14 + s * 30, -46, () => a.part('M-20 8C-20 -20 20 -20 20 8Z', C.GOLD, { shade: ['M4 -20L26 -20L26 12L4 12Z'], shadeColor: C.GOLD_DARK }), s * 34);
          a.part(round(14, 0, 46), C.GOLD, { shade: ['M54 -40C44 24 10 40 -34 24L-34 60L70 60L70 -40Z'], shadeColor: C.GOLD_DARK });
          a.part(round(14, 0, 32), ['#ffffff', '#efe2ea'], { line: 5 });
          a.line('M14 -20L14 0L30 9', INK, 8); a.add('<circle cx="14" cy="0" r="6" fill="#d2323c"/>');
        }, 'data-pivot="14,0"');
      });
    },
  },

  /** A dented steel drum with a flame label and oil running down it. */
  oil_barrel: {
    meta: { name: 'Oil Barrel', tier: 'standard', tip: '96,0', size: 0.42, thrown: true, level: true },
    draw(a) { at(a, a.match ? 53 : 40, a.match ? -66 : -30, () => drawBarrel(a), a.match ? 0 : 27, a.match ? 0.8 : 1); },
  },

  /** Yellow workshop drill with an enormous steel spiral. */
  drill: {
    meta: { name: 'Rock Drill', tier: 'standard', tip: '208,-30', size: 0.66 },
    draw(a) {
      rod(a, 'M-72 -58L-112 -58L-112 4L-72 4', '#5a5a80', 14);
      a.part('M-14 6L26 6L18 58C17 64 13 66 8 66L-10 65C-16 64 -18 60 -18 55Z', C.IRON, { shade: ['M8 2L30 2L24 72L0 72Z'], shadeColor: C.IRON_DARK });
      a.group('bit', () => {
        a.part('M78 -84L98 -86L212 -30L98 26L78 24Z', C.STEEL, { shade: ['M74 -24L216 -30L98 34L74 32Z'], shadeColor: C.STEEL_DARK, light: ['M102 -72L128 -59'], lightWidth: 7 });
        for (const [x, h] of [[104, 52], [136, 36], [166, 21]]) a.part(`M${x} ${-30 - h}L${x + 17} ${-30 - h + 9}C${x + 12} -44 ${x + 4} -10 ${x - 10} ${-30 + h + 6}L${x - 24} ${-30 + h + 12}C${x - 8} -8 ${x - 2} -40 ${x} ${-30 - h}Z`, C.BLUE_STEEL, { line: 5 });
      }, 'data-pivot="80,-30"');
      a.part('M62 -92L84 -92L84 32L62 32Z', C.IRON, { shade: ['M58 -20L88 -20L88 38L58 38Z'], shadeColor: C.IRON_DARK });
      a.part('M-62 -88L52 -88C62 -88 68 -82 68 -72L68 12C68 22 62 28 52 28L-62 28C-74 28 -80 22 -80 12L-80 -72C-80 -82 -74 -88 -62 -88Z', C.YELLOW, { shade: ['M-86 -16L74 -16L74 34L-86 34Z'], shadeColor: C.YELLOW_DARK, light: ['M-56 -74L-16 -74'], lightWidth: 9 });
      // warning stripes, and a chip out of the paint
      a.part('M14 -88L36 -88L10 28L-12 28Z', '#3c3a60', { line: 4 });
      a.part('M46 -88L62 -86L40 28L20 28Z', '#3c3a60', { line: 4 });
      a.detail(() => { a.part('M-76 -4L-60 -10L-50 2L-56 14L-66 12L-76 20Z', C.STEEL, { line: 4 }); });
      a.part('M-56 -88L-50 -108L-10 -108L-4 -88Z', C.RED, { shade: ['M-30 -112L0 -112L0 -84L-30 -84Z'], shadeColor: C.RED_DARK });
      a.rivet(-42, -36, 13, ['#ff8a72', '#c22a3a']);
    },
  },

  /** An old iron claw on a wooden crank gun, with a fat coil of rope. */
  grapple: {
    meta: { name: 'Grappling Hook', tier: 'basic', tip: '176,-26', size: 0.68 },
    draw(a, empty) {
      const hook = () => {
        rod(a, 'M70 -26L132 -26', '#8d8fb4', 14);
        for (const s of [-1, 1]) a.part(`M134 ${-26 + s * 8}C150 ${-26 + s * 34} 128 ${-26 + s * 64} 92 ${-26 + s * 66}L82 ${-26 + s * 92}C140 ${-26 + s * 96} 186 ${-26 + s * 56} 172 ${-26}L134 -26Z`, C.IRON, { shade: s > 0 ? ['M80 20L190 -20L190 80L80 80Z'] : ['M150 -130L190 -130L190 -20L160 -26Z'], shadeColor: C.IRON_DARK, light: s < 0 ? ['M112 -108C130 -106 142 -98 150 -88'] : [], lightWidth: 6 });
        a.part('M120 -40L166 -34L182 -26L166 -18L120 -12Z', C.STEEL, { shade: ['M116 -24L186 -26L186 -6L116 -6Z'], shadeColor: C.STEEL_DARK });
      };
      if (!empty) a.group('hook', hook, 'data-pivot="132,-26"');
      a.part('M-20 -10L18 -10L6 52C5 58 1 60 -4 60L-22 58C-28 57 -31 53 -30 47Z', C.WOOD, { shade: ['M0 -14L24 -14L12 66L-10 66Z'], shadeColor: C.WOOD_DARK });
      a.part('M-26 18L12 20L8 42L-30 38Z', C.BONE, { line: 5 });
      a.part('M-46 -50L80 -50C88 -50 92 -46 92 -38L92 -14C92 -6 88 -2 80 -2L-46 -2C-56 -2 -60 -8 -60 -16L-60 -36C-60 -44 -56 -50 -46 -50Z', C.WOOD, { shade: ['M-64 -20L96 -20L96 4L-64 4Z'], shadeColor: C.WOOD_DARK, light: ['M50 -42L74 -42'], lightWidth: 6 });
      a.part('M74 -58L94 -58L94 6L74 6Z', C.IRON, { shade: ['M70 -22L98 -22L98 12L70 12Z'], shadeColor: C.IRON_DARK });
      // the coil
      a.group('coil', () => {
        ball(a, -4, -46, 50, ['#ffe0a4', '#d99a58', '#96584a'], '#7c4450');
        a.part(round(-4, -46, 30), ['#e8b878', '#a86848'], { line: 5 });
        a.part(round(-4, -46, 13), C.IRON, { line: 5 });
      }, 'data-pivot="-4,-46"');
      rod(a, 'M-50 -36C-88 -30 -94 2 -80 30', '#d99a58', 11);
    },
    reloads: true,
    shot: { length: 27, draw(a) {
      rod(a, 'M-62 0L20 0', '#8d8fb4', 14);
      for (const s of [-1, 1]) a.part(`M4 ${s * 6}C2 ${s * 34} -18 ${s * 50} -48 ${s * 50}L-52 ${s * 72}C-2 ${s * 74} 34 ${s * 42} 34 0L4 0Z`, C.IRON);
      a.part('M-6 -14L34 -9L54 0L34 9L-6 14Z', C.STEEL); a.part(round(-64, 0, 13), C.GOLD);
    } },
  },

  /** The classic: an olive pineapple with a key tag on the ring. */
  grenade: {
    meta: { name: 'Frag Grenade', tier: 'basic', tip: '90,-40', size: 0.4, thrown: true },
    draw(a) {
      at(a, 24, -26, () => {
        a.part('M-66 -30C-56 -62 56 -62 66 -30C76 -4 72 30 54 52C36 72 -36 72 -54 52C-72 30 -76 -4 -66 -30Z', C.OLIVE, { shade: ['M44 -70C58 10 6 44 -72 30L-72 84L84 84L84 -70Z'], shadeColor: C.OLIVE_DARK, light: ['M-54 -8C-54 -26 -44 -36 -32 -40'], lightWidth: 9 });
        for (const d of ['M-26 -52C-34 -14 -32 34 -22 64', 'M26 -52C34 -14 32 34 22 64', 'M-70 -12C-34 0 34 0 70 -12', 'M-66 28C-30 40 30 40 66 28']) a.line(d, INK, a.match ? 7 : 6);
        a.part('M-32 -76L32 -76L36 -48L-36 -48Z', C.STEEL, { shade: ['M6 -80L42 -80L42 -44L6 -44Z'], shadeColor: C.STEEL_DARK });
        a.part('M-22 -98L42 -98C70 -96 88 -70 92 -28L74 -24C68 -54 56 -72 34 -76L-22 -76Z', C.GOLD, { shade: ['M54 -100L100 -60L100 -20L70 -20C66 -50 58 -66 40 -78Z'], shadeColor: C.GOLD_DARK, light: ['M-10 -89L20 -89'], lightWidth: 5 });
        rod(a, 'M-24 -88L-42 -84', '#a9b3cf', 6); a.add(`<circle cx="-62" cy="-84" r="22" fill="none" stroke="${INK}" stroke-width="${a.match ? 21 : 18}"/><circle cx="-62" cy="-84" r="22" fill="none" stroke="#c4cbe0" stroke-width="7"/>`);
        a.detail(() => a.group('tag', () => at(a, -78, -70, () => { rod(a, 'M0 0L0 12', '#f2ede8', 3, 7); a.part('M-15 12L15 12L15 48L0 58L-15 48Z', C.RED, { line: 5 }); a.add('<circle cx="0" cy="24" r="5" fill="#fff"/>'); }, -TILT), 'data-pivot="-78,-70"'));
      });
    },
  },

  /** A bone skull sealed with a gold band; the poison glows through its eyes. */
  poison_grenade: {
    meta: { name: 'Poison Grenade', tier: 'epic', tip: '100,-40', size: 0.42, thrown: true },
    draw(a) {
      at(a, 34, -24, () => {
        a.detail(() => a.group('gas', () => { a.glow(4, -112, 40, '#a8ff4a', 0.7); for (const [x, y, r] of [[-20, -110, 15], [30, -116, 17], [6, -130, 20]]) a.part(round(x, y, r), C.TOXIC, { line: 5 }); }));
        a.glow(0, 0, 98, '#a8ff4a', a.match ? 0.35 : 0.6);
        a.part('M-40 40L-34 82C-32 88 -28 90 -22 90L26 90C32 90 36 88 38 82L44 40Z', C.BONE, { shade: ['M10 36L50 36L44 96L10 96Z'], shadeColor: C.BONE_DARK });
        a.line('M-12 62L-12 88M14 62L14 88', INK, 6);
        a.part('M-78 -6C-80 -56 -46 -78 0 -78C48 -78 82 -54 80 -4C80 22 68 34 52 40C46 56 -44 56 -50 40C-66 34 -78 22 -78 -6Z', C.BONE, { shade: ['M50 -84C70 0 20 44 -80 20L-80 70L90 70L90 -84Z'], shadeColor: C.BONE_DARK, light: ['M-62 -18C-60 -42 -46 -56 -28 -61'], lightWidth: 10 });
        for (const [x, r] of [[-28, 24], [36, 22]]) { a.part(round(x, -2, r), '#30264a', { line: 5 }); a.glow(x, -2, r * 1.5, '#c8ff5a', 0.9); a.add(`<circle cx="${x + 3}" cy="-2" r="${r * 0.52}" fill="#c8ff3a"/><circle cx="${x + 1}" cy="-5" r="${r * 0.22}" fill="#fff"/>`); }
        a.part('M4 20L16 36L-6 36Z', '#30264a', { line: 4 });
        a.part('M-30 -96L30 -96L34 -70L-34 -70Z', C.GOLD, { shade: ['M4 -100L40 -100L40 -66L4 -66Z'], shadeColor: C.GOLD_DARK });
        a.detail(() => a.line('M52 -56L40 -42L52 -34L44 -24', '#8f6a88', 6));
      });
    },
  },

  /** A copper cup with fins, packed with little bombs like scoops of ice cream. */
  cluster_mortar: {
    meta: { name: 'Cluster Mortar', tier: 'standard', tip: '120,-26', size: 0.49, thrown: true },
    draw(a) {
      at(a, 16, -26, () => {
        for (const s of [-1, 1]) a.part(`M-56 ${s * 20}L-116 ${s * 62}L-118 ${s * 14}L-70 0Z`, C.TEAL, { shade: s > 0 ? ['M-124 30L-50 6L-50 70L-124 70Z'] : [], shadeColor: C.TEAL_DARK });
        for (const [x, y] of [[62, -40], [62, 40], [102, -22], [102, 24], [70, 0]]) clusterBomb(a, x, y, 31);
        a.part('M-78 -22C-60 -44 -10 -62 44 -64L44 64C-10 62 -60 44 -78 22Z', C.COPPER, { shade: ['M-84 12C-20 34 20 34 50 18L50 70L-84 70Z'], shadeColor: C.COPPER_DARK, light: ['M-44 -30C-26 -38 -8 -44 8 -47'], lightWidth: 9 });
        a.part('M34 -72L58 -72L58 72L34 72Z', C.GOLD, { shade: ['M30 12L62 12L62 78L30 78Z'], shadeColor: C.GOLD_DARK, light: ['M46 -60L46 -40'], lightWidth: 6 });
        // carved tally of five
        a.detail(() => a.line('M-34 -12L-34 18M-20 -14L-20 20M-6 -16L-6 22M8 -18L8 24M-46 16L20 -12', '#6e2848', 6));
      });
    },
    shot: { length: 15, draw(a) { clusterBomb(a, 0, 0, 40); } },
  },

  /** A snow globe with a grumpy snowman frozen inside. */
  freeze_orb: {
    meta: { name: 'Freeze Orb', tier: 'standard', tip: '90,-40', size: 0.4, thrown: true },
    draw(a) {
      at(a, 26, -30, () => {
        a.part('M-52 46L52 46L70 92C72 98 68 102 62 102L-62 102C-68 102 -72 98 -70 92Z', C.NAVY, { shade: ['M10 42L80 42L80 108L10 108Z'], shadeColor: C.NAVY_DARK, light: ['M-46 62L-50 76'], lightWidth: 8 });
        a.part(round(0, -8, 74), ['#dcf8ff', '#7fd4ff', '#3f8ede'], { shade: ['M48 -84C56 10 0 48 -78 26L-78 80L86 80L86 -84Z'], shadeColor: '#3f84d0' });
        a.add('<path d="M-66 24C-30 8 34 8 66 24C52 56 24 66 0 66C-26 66 -54 54 -66 24Z" fill="#ffffff"/>');
        a.group('snowman', () => {
          a.part(round(2, 18, 28), ['#ffffff', '#cfe0f6'], { line: 5 }); a.part(round(2, -22, 21), ['#ffffff', '#cfe0f6'], { line: 5 });
          a.part('M4 -22L32 -16L4 -12Z', C.ORANGE, { line: 4 }); a.line('M-10 -34L0 -29M22 -35L12 -29', INK, 5); a.add(`<circle cx="-4" cy="-25" r="4" fill="${INK}"/><circle cx="14" cy="-27" r="4" fill="${INK}"/>`);
          a.detail(() => a.part('M-20 -4L24 -4L22 8L-18 8Z', C.RED, { line: 4 }));
        });
        a.add('<circle cx="-40" cy="-22" r="6" fill="#fff"/><circle cx="42" cy="-40" r="6" fill="#fff"/><circle cx="-34" cy="6" r="5" fill="#fff"/><circle cx="46" cy="-4" r="5" fill="#fff"/>');
        a.line('M-54 -22C-50 -44 -38 -56 -22 -62', '#fff', 9);
        a.part('M-60 38C-30 58 30 58 60 38L64 56C30 74 -30 74 -64 56Z', C.STEEL, { shade: ['M10 36L70 30L70 80L10 80Z'], shadeColor: C.STEEL_DARK });
      });
    },
  },

  /** Two brass halves forced apart by the lightning between them. */
  shock_orb: {
    meta: { name: 'Shock Orb', tier: 'advanced', tip: '110,-30', size: 0.43, thrown: true },
    draw(a) {
      at(a, 38, -26, () => {
        a.glow(0, 0, 104, '#ffe85a', a.match ? 0.5 : 0.8);
        a.part('M-22 -62L22 -62L22 62L-22 62Z', ['#fffde0', '#ffe03a'], { line: 5 });
        a.group('arc', () => a.part('M-10 -66L12 -66L2 -26L18 -22L-4 14L12 20L-8 66L-18 66L-10 28L-22 22L-4 -14L-20 -20Z', ['#ffffff', '#5af0ff'], { line: 5 }), 'data-pivot="0,0"');
        for (const s of [-1, 1]) {
          rod(a, `M${s * 74} 0L${s * 104} 0`, '#8b8fae', 12); ball(a, s * 112, 0, 18, C.RED, C.RED_DARK);
          a.part(`M${s * 24} -72C${s * 62} -68 ${s * 88} -38 ${s * 88} 0C${s * 88} 38 ${s * 62} 68 ${s * 24} 72Z`, C.BRASS, { shade: [s > 0 ? 'M62 -76C70 20 50 50 20 54L20 80L96 80L96 -76Z' : 'M-20 30C-50 40 -76 30 -94 12L-94 80L-20 80Z'], shadeColor: C.BRASS_DARK, light: s < 0 ? ['M-72 -14C-68 -34 -58 -46 -44 -54'] : [], lightWidth: 9 });
        }
        a.detail(() => { a.rivet(-46, 22, 8, C.RED); a.rivet(52, -18, 8, C.RED); });
        a.part('M36 6L70 -4L74 14L40 26Z', C.BONE, { line: 5 });
      });
    },
  },

  /** Two teal tanks with little wings and a dial that is always in the red. */
  jetpack: {
    meta: { name: 'Jetpack', tier: 'advanced', tip: '90,-30', size: 0.6, level: true },
    draw(a) {
      at(a, 40, -20, () => {
        a.detail(() => a.group('flames', () => { for (const x of [-38, 38]) { a.glow(x, 112, 36, '#ff9a2a', 0.85); a.part(`M${x - 22} 84C${x - 28} 112 ${x - 10} 118 ${x} 146C${x + 10} 118 ${x + 28} 112 ${x + 22} 84Z`, ['#ff5a22', '#ff8a2a']); a.add(`<path d="M${x - 11} 86C${x - 14} 102 ${x - 4} 108 ${x} 122C${x + 4} 108 ${x + 14} 102 ${x + 11} 86Z" fill="#fff3b0"/>`); } }));
        for (const s of [-1, 1]) a.part(`M${s * 60} -36C${s * 96} -66 ${s * 130} -66 ${s * 146} -54C${s * 140} -40 ${s * 134} -36 ${s * 126} -32C${s * 130} -26 ${s * 126} -14 ${s * 112} -12C${s * 112} -2 ${s * 104} 8 ${s * 92} 6C${s * 82} 18 ${s * 70} 18 ${s * 60} 14Z`, C.PEARL, { shade: [`M${s * 56} -8C${s * 90} -10 ${s * 120} -30 ${s * 150} -56L${s * 150} 24L${s * 56} 24Z`], shadeColor: C.PEARL_DARK });
        a.part('M-22 -30L22 -30L22 40L-22 40Z', C.IRON);
        for (const x of [-38, 38]) {
          a.part(`M${x - 20} 58L${x + 20} 58L${x + 29} 90L${x - 29} 90Z`, C.IRON, { shade: [`M${x + 4} 54L${x + 34} 54L${x + 34} 94L${x + 4} 94Z`], shadeColor: C.IRON_DARK });
          a.part(`M${x - 32} -44C${x - 32} -84 ${x + 32} -84 ${x + 32} -44L${x + 32} 50C${x + 32} 60 ${x + 26} 64 ${x + 18} 64L${x - 18} 64C${x - 26} 64 ${x - 32} 60 ${x - 32} 50Z`, C.TEAL, { shade: [`M${x + 10} -84L${x + 38} -84L${x + 38} 70L${x + 10} 70Z`], shadeColor: C.TEAL_DARK, light: [`M${x - 17} -44L${x - 17} -14`], lightWidth: 9 });
          a.part(`M${x - 34} 22L${x + 34} 22L${x + 34} 40L${x - 34} 40Z`, C.ORANGE, { shade: [`M${x + 10} 18L${x + 40} 18L${x + 40} 44L${x + 10} 44Z`], shadeColor: C.ORANGE_DARK });
        }
        a.part(round(0, -16, 27), C.GOLD); a.part(round(0, -16, 17), ['#ffffff', '#ffe0d8'], { line: 4.5 }); a.line('M0 -16L10 -25', '#d2323c', 7);
      });
    },
  },

  /** A heart-shaped first aid case with a handle, gold trim and a plaster. */
  medkit: {
    meta: { name: 'Medkit', tier: 'epic', tip: '100,-30', size: 0.42, level: true },
    draw(a) {
      at(a, 34, -34, () => {
        a.glow(0, 0, 106, '#ff8aa0', a.match ? 0.35 : 0.7);
        rod(a, 'M-28 -62C-30 -108 30 -108 28 -62', '#f2a933', 13);
        const heart = (k) => `M0 ${88 * k}C${-40 * k} ${56 * k} ${-100 * k} ${20 * k} ${-96 * k} ${-28 * k}C${-92 * k} ${-74 * k} ${-28 * k} ${-84 * k} 0 ${-44 * k}C${28 * k} ${-84 * k} ${92 * k} ${-74 * k} ${96 * k} ${-28 * k}C${100 * k} ${20 * k} ${40 * k} ${56 * k} 0 ${88 * k}Z`;
        a.part(heart(1), C.GOLD, { shade: ['M60 -90C70 0 30 50 -60 40L-60 100L110 100L110 -90Z'], shadeColor: C.GOLD_DARK });
        a.part(heart(0.82), ['#ff8a8a', '#e8384e', '#a82050'], { shade: ['M50 -80C58 0 20 36 -70 22L-70 90L100 90L100 -80Z'], shadeColor: '#8e1c50', light: ['M-60 -20C-60 -38 -50 -48 -36 -50'], lightWidth: 10 });
        a.part('M-14 -34L14 -34L14 -14L34 -14L34 14L14 14L14 34L-14 34L-14 14L-34 14L-34 -14L-14 -14Z', ['#ffffff', '#f2e4ee']);
        a.detail(() => at(a, 52, 24, () => { a.part('M-28 -11L28 -11C35 -11 35 11 28 11L-28 11C-35 11 -35 -11 -28 -11Z', ['#ffe2c4', '#e6ae8c'], { line: 5 }); a.line('M-8 -5L-8 5M8 -5L8 5', '#b8705c', 5); }, -48));
      });
    },
  },

  /** A soap-bubble wand that blew the perfect bubble. */
  bubble_shield: {
    meta: { name: 'Bubble Shield', tier: 'advanced', tip: '170,0', size: 0.56, level: true },
    draw(a) {
      a.part('M-74 -14C-60 -20 20 -16 44 -12L44 12C20 16 -60 20 -74 14C-82 8 -82 -8 -74 -14Z', C.VIOLET, { shade: ['M-84 3L48 3L48 24L-84 24Z'], shadeColor: C.VIOLET_DARK, light: ['M-58 -8L-28 -8'], lightWidth: 5 });
      for (const x of [-48, -14]) a.part(`M${x} -20L${x + 13} -20L${x + 13} 20L${x} 20Z`, ['#ff9ad8', '#e0509a'], { line: 5 });
      a.group('bubble', () => {
        a.glow(118, 0, 110, '#8ad8ff', a.match ? 0.3 : 0.6);
        const id = a.uid('b');
        a.defs.push(`<radialGradient id="${id}" cx=".42" cy=".38" r=".62"><stop offset="0" stop-color="#ffffff" stop-opacity=".55"/><stop offset=".55" stop-color="#a5dcff" stop-opacity=".75"/><stop offset=".82" stop-color="#c9a5ff"/><stop offset="1" stop-color="#ff9ad8"/></radialGradient>`);
        a.add(`<path d="${round(118, 0, 74)}" fill="url(#${id})"/>`);
        a.add('<path d="M176 -20C178 30 140 58 96 54C140 74 186 44 186 0Z" fill="#8f6ae0" opacity=".55"/>');
        a.add(`<path d="${round(118, 0, 74)}" fill="none" stroke="${INK}" stroke-width="${a.match ? 24 : 21}"/><path d="${round(118, 0, 74)}" fill="none" stroke="#ff7ac8" stroke-width="10"/>`);
        a.line('M66 -16C70 -38 82 -50 100 -56', '#fff', 11); a.add('<circle cx="150" cy="34" r="8" fill="#fff"/>');
        // a shield in the soap
        a.part('M118 -34C130 -26 142 -24 150 -24C152 8 142 26 118 38C94 26 84 8 86 -24C94 -24 106 -26 118 -34Z', ['#ffffff', '#8ad0ff', '#4a7ee0'], { shade: ['M118 -40L156 -40L156 44L118 44Z'], shadeColor: '#3f62c8' });
      }, 'data-pivot="118,0"');
      a.group('drops', () => { for (const [x, y, r] of [[34, -56, 17], [6, -84, 11], [38, 52, 12]]) { a.part(round(x, y, r), ['#e6f6ff', '#b0c0ff', '#e0a0f0'], { line: 5 }); a.add(`<circle cx="${x - r * 0.3}" cy="${y - r * 0.35}" r="${r * 0.28}" fill="#fff"/>`); } });
    },
  },

  /** A tiny stone fort with a wooden door and a patched flag. */
  bunker: {
    meta: { name: 'Bunker Kit', tier: 'basic', tip: '110,-30', size: 0.45, level: true },
    draw(a) {
      at(a, 34, 0, () => {
        a.group('flag', () => {
          rod(a, 'M36 -80L36 -156', '#9a5a3c', 8);
          a.part('M38 -156C58 -166 78 -146 102 -154L94 -132L102 -108C78 -100 58 -120 38 -110Z', C.ORANGE, { shade: ['M34 -128C60 -136 80 -114 106 -124L106 -96L34 -96Z'], shadeColor: C.ORANGE_DARK });
          a.detail(() => a.part('M56 -144L74 -141L72 -126L55 -129Z', C.BONE, { line: 4 }));
        }, 'data-pivot="36,-80"');
        a.part('M-100 22C-104 -48 -60 -92 0 -92C60 -92 104 -48 100 22Z', C.STONE, { shade: ['M56 -96C76 -30 50 0 -104 0L-104 30L110 30L110 -96Z'], shadeColor: C.STONE_DARK, light: ['M-80 -22C-74 -46 -60 -62 -42 -71'], lightWidth: 10 });
        for (const d of ['M-92 -26L-58 -26L-52 -58', 'M-12 -90L-10 -62L22 -62L28 -84', 'M94 -28L66 -28L58 -56']) a.line(d, '#565070', 7);
        // lookout with eyes
        a.part('M-46 -46L46 -46C52 -46 54 -42 54 -38L54 -24C54 -20 52 -16 46 -16L-46 -16C-52 -16 -54 -20 -54 -24L-54 -38C-54 -42 -52 -46 -46 -46Z', '#30264a', { line: 5 });
        for (const x of [-16, 20]) a.add(`<circle cx="${x}" cy="-31" r="10" fill="#fff"/><circle cx="${x + 3}" cy="-31" r="4.6" fill="${INK}"/>`);
        a.part('M-22 24L-22 -2C-22 -10 26 -10 26 -2L26 24Z', C.WOOD);
        a.part('M-112 18L112 18C120 18 122 22 122 30C122 40 118 44 110 44L-110 44C-118 44 -122 40 -122 30C-122 22 -120 18 -112 18Z', C.GREEN, { shade: ['M-126 34L126 30L126 50L-126 50Z'], shadeColor: C.GREEN_DARK });
      });
    },
  },

  /** A bunch of poison grapes: every grape goes off. */
  toxic_cluster: {
    meta: { name: 'Toxic Cluster', tier: 'epic', tip: '130,-30', size: 0.49, thrown: true },
    draw(a) {
      at(a, 24, -28, () => {
        a.glow(24, 0, 108, '#b4ff3a', a.match ? 0.4 : 0.75);
        rod(a, 'M-62 0C-88 -4 -96 -20 -92 -44', '#7f3fc8', 14);
        a.part('M-66 -10C-92 -54 -58 -96 -8 -92C-18 -84 -16 -76 -10 -70C-22 -66 -22 -56 -20 -48C-36 -46 -52 -30 -66 -10Z', C.VIOLET, { shade: ['M-70 -6C-60 -50 -40 -74 -4 -90L0 -40L-60 0Z'], shadeColor: C.VIOLET_DARK });
        const grapes = [[-34, -36, 30], [-34, 36, 30], [14, -50, 30], [14, 50, 30], [56, -30, 30], [56, 30, 30], [-12, 0, 32], [98, 0, 30], [40, 0, 33]];
        for (const [x, y, r] of grapes) ball(a, x, y, r, C.TOXIC, C.TOXIC_DARK);
        a.part('M-78 -24L-56 -28L-52 26L-74 24Z', C.GOLD, { shade: ['M-82 2L-48 2L-48 32L-82 32Z'], shadeColor: C.GOLD_DARK });
        // one grape is looking at you
        a.group('face', () => { a.line('M24 -14L36 -8M60 -14L48 -8', INK, 6); a.add(`<circle cx="33" cy="0" r="5.5" fill="${INK}"/><circle cx="51" cy="0" r="5.5" fill="${INK}"/>`); a.line('M32 15C38 10 46 10 52 15', INK, 5); });
      });
    },
    shot: { length: 15, draw(a) { ball(a, 0, 0, 40, C.TOXIC, C.TOXIC_DARK); a.line('M-10 -14L2 -8M28 -14L16 -8', INK, 7); a.add(`<circle cx="0" cy="3" r="6" fill="${INK}"/><circle cx="18" cy="3" r="6" fill="${INK}"/>`); } },
  },

  /** A plague doctor's mask with a wide hat, glowing goggles and a stitched beak. */
  plague_mortar: {
    meta: { name: 'Plague Mortar', tier: 'epic', tip: '170,10', size: 0.54, thrown: true },
    draw(a) {
      at(a, 28, -28, () => {
        a.glow(10, 0, 104, '#4aff9a', a.match ? 0.35 : 0.65);
        a.part('M30 -46C80 -46 132 -14 158 44C120 26 80 40 36 44Z', C.BONE, { shade: ['M30 14C80 6 120 14 164 50L30 56Z'], shadeColor: C.BONE_DARK, light: ['M66 -30C84 -24 98 -15 110 -3'], lightWidth: 8 });
        a.detail(() => a.line('M70 14L78 30M90 10L98 26M110 12L118 26', '#7c4438', 6));
        a.part('M-66 -30C-66 -66 56 -70 60 -24C64 20 54 62 10 72C-40 78 -70 40 -66 -30Z', C.LEATHER, { shade: ['M40 -70C46 20 0 44 -72 30L-72 84L70 84L70 -70Z'], shadeColor: C.LEATHER_DARK });
        a.part(round(8, -6, 35), C.GOLD, { shade: ['M38 -40C36 10 10 22 -30 14L-30 34L50 34L50 -40Z'], shadeColor: C.GOLD_DARK });
        a.group('eye', () => { a.glow(8, -6, 50, '#6affa0', 0.9); a.part(round(8, -6, 22), ['#f0ffd0', '#5aff8a', '#1fa86a'], { line: 5 }); a.line('M-6 -10C-4 -18 0 -21 6 -22', '#fff', 6); }, 'data-pivot="8,-6"');
        // hat
        a.part('M-54 -56L-44 -122C-42 -130 -36 -132 -28 -130L38 -118C46 -116 48 -112 46 -104L42 -50Z', C.LEATHER, { shade: ['M10 -130L54 -130L54 -46L10 -46Z'], shadeColor: C.LEATHER_DARK, light: ['M-32 -112L-36 -88'], lightWidth: 7 });
        a.part('M-52 -76L44 -70L42 -48L-55 -54Z', ['#8affb0', '#2fc47a', '#1f7a64'], { line: 5 });
        a.part('M-108 -54C-60 -66 60 -62 98 -44C104 -38 100 -30 92 -30C40 -42 -50 -46 -102 -36C-112 -36 -116 -50 -108 -54Z', C.LEATHER, { shade: ['M-116 -42C-50 -54 50 -50 104 -36L104 -20L-116 -20Z'], shadeColor: C.LEATHER_DARK });
        a.part('M-50 40L-84 78L-46 84L-20 66Z', C.GOLD, { shade: ['M-60 70L-20 58L-20 90L-60 90Z'], shadeColor: C.GOLD_DARK });
      });
    },
    shot: { length: 16, draw(a) { ball(a, 0, 0, 38, C.LEATHER, C.LEATHER_DARK); a.part(round(8, -2, 21), ['#f0ffd0', '#5aff8a', '#1fa86a'], { line: 5 }); a.add('<circle cx="2" cy="-9" r="6" fill="#fff"/>'); } },
  },

  /** A giant snowflake of razor ice around a golden heart. */
  frost_mortar: {
    meta: { name: 'Frost Mortar', tier: 'epic', tip: '110,-30', size: 0.5, thrown: true },
    draw(a) {
      at(a, 46, -30, () => {
        a.glow(0, 0, 108, '#7ae8ff', a.match ? 0.45 : 0.85);
        a.group('flake', () => { for (let i = 0; i < 6; i++) shardArm(a, i * 60 + 5, 104); });
        a.part('M0 -44L38 -22L38 22L0 44L-38 22L-38 -22Z', C.GOLD, { shade: ['M20 -50L46 -30L46 30L0 52L-46 28L-38 10C0 20 20 0 20 -50Z'], shadeColor: C.GOLD_DARK });
        a.group('core', () => { a.part('M0 -27L23 -13L23 13L0 27L-23 13L-23 -13Z', ['#ffffff', '#7cecff', '#2f86e0'], { shade: ['M4 -30L28 -14L28 16L0 30Z'], shadeColor: '#2f74d8', line: 5, light: ['M-13 -8L-3 -15'], lightWidth: 6 }); }, 'data-pivot="0,0"');
      });
    },
    shot: { length: 19, draw(a) { a.part('M-46 0L-14 -24L46 0L-14 24Z', C.ICE, { shade: ['M-50 4L50 0L50 30L-50 30Z'], shadeColor: C.ICE_DARK, light: ['M-14 -12L6 -5'], lightWidth: 6 }); } },
  },

  /** A furious little thundercloud on a golden leash. */
  storm_orb: {
    meta: { name: 'Storm Orb', tier: 'epic', tip: '120,-30', size: 0.49, thrown: true },
    draw(a) {
      at(a, 40, -40, () => {
        a.glow(0, 14, 112, '#c88aff', a.match ? 0.4 : 0.75);
        a.group('bolts', () => { for (const [x, y, r, k] of [[-44, 92, 12, 1.45], [48, 92, -8, 1.45]]) at(a, x, y, () => a.part(BOLT, C.YELLOW, { shade: ['M10 -44L34 -44L30 -4L-14 50L6 0Z'], shadeColor: C.YELLOW_DARK }), r, k); });
        a.part('M-70 44C-104 42 -114 2 -84 -12C-92 -52 -44 -72 -22 -50C-6 -88 56 -80 56 -38C92 -46 116 -6 94 20C88 38 74 44 60 44Z', C.VIOLET, { shade: ['M-110 20C-60 34 60 30 74 -44L120 -44L120 54L-110 54Z'], shadeColor: C.VIOLET_DARK, light: ['M-68 -22C-66 -36 -56 -44 -42 -43', 'M4 -58C12 -66 24 -66 32 -60'], lightWidth: 9 });
        a.group('face', () => {
          for (const x of [-18, 34]) a.add(`<circle cx="${x}" cy="-4" r="15" fill="#fff" stroke="${INK}" stroke-width="5"/><circle cx="${x + 4}" cy="-1" r="6.5" fill="${INK}"/>`);
          a.line('M-40 -26L-4 -12M56 -26L20 -12', INK, 9); a.line('M-8 26C2 16 16 16 26 26', INK, 6);
        });
        a.part('M-112 14C-100 34 -60 48 -10 48C50 48 96 32 108 10L116 24C104 50 50 66 -8 66C-66 66 -112 50 -122 28Z', C.GOLD, { shade: ['M20 40L120 0L120 70L20 70Z'], shadeColor: C.GOLD_DARK });
      });
    },
  },

  /** A horseshoe magnet wrapped around a bomb; sparks jump between the poles. Only from chests. */
  magnet_bomb: {
    meta: { name: 'Magnet Bomb', tier: 'epic', tip: '110,-30', size: 0.43, thrown: true },
    draw(a) {
      at(a, 34, -26, () => {
        a.glow(30, 0, 108, '#5ab8ff', a.match ? 0.4 : 0.75);
        // the magnet, open to the right, with silver poles
        a.part('M104 -92L10 -92C-46 -92 -92 -52 -92 0C-92 52 -46 92 10 92L104 92L104 46L12 46C-20 46 -42 26 -42 0C-42 -26 -20 -46 12 -46L104 -46Z', C.RED, { shade: ['M110 70L10 70C-34 70 -66 50 -78 14L-100 14L-100 100L110 100Z', 'M110 -56L12 -56C-20 -56 -42 -40 -50 -10L-36 -10L-20 -40L110 -40Z'], shadeColor: C.RED_DARK, light: ['M-74 -14C-70 -44 -44 -72 -8 -77', 'M10 -78L34 -78'], lightWidth: 10 });
        for (const s of [-1, 1]) {
          a.part(`M58 ${s * 69 - 27}L106 ${s * 69 - 27}C112 ${s * 69 - 27} 114 ${s * 69 - 23} 114 ${s * 69 - 18}L114 ${s * 69 + 18}C114 ${s * 69 + 23} 112 ${s * 69 + 27} 106 ${s * 69 + 27}L58 ${s * 69 + 27}Z`, C.STEEL, { shade: [`M54 ${s * 69 + 6}L120 ${s * 69 + 6}L120 ${s * 69 + 34}L54 ${s * 69 + 34}Z`], shadeColor: C.STEEL_DARK, light: [`M70 ${s * 69 - 15}L94 ${s * 69 - 15}`], lightWidth: 6 });
          a.detail(() => a.rivet(-28 + (s > 0 ? 0 : 4), s * 68, 8, C.STEEL));
        }
        // sparks between the poles
        a.group('arc', () => {
          a.part('M80 -40L98 -40L90 -14L108 -12L88 12L104 16L84 42L74 42L82 20L68 16L84 -8L68 -12Z', ['#ffffff', '#5ac8ff'], { line: 5 });
        }, 'data-pivot="88,0"');
        // the bomb core
        ball(a, 8, 0, 45, C.IRON, C.IRON_DARK);
        a.part(round(12, 0, 23), C.GOLD, { line: 5, shade: ['M30 -26C32 6 10 20 -14 12L-14 30L40 30L40 -26Z'], shadeColor: C.GOLD_DARK });
        a.group('core', () => { a.glow(12, 0, 34, '#5ac8ff', 0.9); a.part(round(12, 0, 14), ['#ffffff', '#7ad8ff', '#2f8ee8'], { line: 4.5 }); }, 'data-pivot="12,0"');
      });
    },
  },

  /** A ray gun out of an old space film: a round tank, cooling fins and a glowing dish. Only from chests. */
  swap_ray: {
    meta: { name: 'Swap Ray', tier: 'epic', muzzle: '178,-34', size: 0.62 },
    draw(a) {
      a.glow(178, -34, 66, '#c06aff', a.match ? 0.55 : 0.9);
      // fin on the back, grip, trigger
      a.part('M-66 -44C-84 -64 -102 -92 -98 -106C-72 -106 -36 -88 -22 -70Z', C.TEAL, { shade: ['M-70 -40L-92 -80L-20 -62L-20 -40Z'], shadeColor: C.TEAL_DARK });
      a.line('M26 0C34 22 20 32 4 30', INK, a.match ? 21 : 18); a.line('M26 0C34 22 20 32 4 30', '#f2a933', 7);
      a.part('M-34 -8L14 -8L2 54C1 60 -3 62 -8 62L-34 60C-41 59 -44 54 -42 47Z', C.IRON, { shade: ['M-6 -12L20 -12L8 68L-18 68Z'], shadeColor: C.IRON_DARK });
      a.detail(() => a.line('M-32 18L-10 20M-35 34L-13 36', '#8d8fb4', 6));
      // barrel and cooling rings
      a.part('M54 -48L150 -44L150 -24L54 -20Z', C.STEEL, { shade: ['M50 -32L156 -32L156 -14L50 -14Z'], shadeColor: C.STEEL_DARK });
      for (const [x, h] of [[76, 34], [104, 28], [130, 22]]) a.part(`M${x - 7} ${-34 - h}C${x - 7} ${-39 - h} ${x + 7} ${-39 - h} ${x + 7} ${-34 - h}L${x + 7} ${-34 + h}C${x + 7} ${-29 + h} ${x - 7} ${-29 + h} ${x - 7} ${-34 + h}Z`, C.TEAL, { line: 5, shade: [`M${x - 12} -28L${x + 12} -28L${x + 12} 12L${x - 12} 12Z`], shadeColor: C.TEAL_DARK });
      // the round body, with a window
      a.part('M-74 -36C-74 -72 -36 -88 0 -86C38 -84 66 -62 66 -34C66 -6 38 14 0 16C-36 18 -74 0 -74 -36Z', C.VIOLET, { shade: ['M48 -84C56 -30 10 -10 -80 -22L-80 24L74 24L74 -84Z'], shadeColor: C.VIOLET_DARK, light: ['M-56 -42C-52 -60 -34 -70 -14 -72'], lightWidth: 9 });
      a.part(round(6, -36, 27), C.GOLD, { shade: ['M28 -66C30 -28 6 -14 -24 -24L-24 -4L40 -4L40 -66Z'], shadeColor: C.GOLD_DARK });
      a.part(round(6, -36, 17), ['#e8fff8', '#4af0d8', '#1f9ea8'], { line: 5 });
      a.group('swirl', () => a.line('M6 -36C10 -42 16 -36 11 -30C4 -24 -5 -30 -3 -39', '#ffffff', 5), 'data-pivot="6,-36"');
      a.part('M50 -56L68 -56L68 -12L50 -12Z', C.GOLD, { shade: ['M46 -30L72 -30L72 -6L46 -6Z'], shadeColor: C.GOLD_DARK, line: 6 });
      // the dish at the tip
      a.group('dish', () => {
        a.part('M146 -40C150 -62 164 -84 184 -90L184 22C164 16 150 -6 146 -28Z', C.VIOLET, { shade: ['M142 -26L190 -26L190 28L142 28Z'], shadeColor: C.VIOLET_DARK });
        a.part('M184 -92C198 -92 204 -62 204 -34C204 -6 198 24 184 24C172 24 166 -6 166 -34C166 -62 172 -92 184 -92Z', ['#ffe0ff', '#d07aff', '#7a3ad0'], { line: 6 });
        a.part('M186 -56C194 -56 196 -44 196 -34C196 -24 194 -12 186 -12C179 -12 176 -24 176 -34C176 -44 179 -56 186 -56Z', ['#f4fffc', '#5af0dc'], { line: 4 });
      }, 'data-pivot="184,-34"');
    },
  },

  /** Dark iron, gold bands and a crack that shows what is inside. Too heavy to run from. Only from chests. */
  titan_grenade: {
    meta: { name: 'Titan Grenade', tier: 'epic', tip: '110,-30', size: 0.46, thrown: true },
    draw(a) {
      at(a, 38, -30, () => {
        a.glow(0, 8, 118, '#ff5a2a', a.match ? 0.35 : 0.6);
        // cap and lever
        a.part('M-36 -108L36 -108L42 -66L-42 -66Z', C.IRON, { shade: ['M8 -112L48 -112L48 -62L8 -62Z'], shadeColor: C.IRON_DARK });
        a.part('M-24 -128L40 -128C82 -126 106 -92 108 -40L86 -36C80 -76 62 -98 34 -100L-24 -100Z', C.GOLD, { shade: ['M60 -130L120 -80L120 -30L82 -30C78 -70 62 -94 42 -104Z'], shadeColor: C.GOLD_DARK, light: ['M-10 -118L24 -118'], lightWidth: 6 });
        // the body
        a.part(round(0, 8, 88), ['#6a6790', '#46436c', '#2c2848'], { shade: ['M54 -76C64 26 -2 62 -92 42L-92 106L98 106L98 -76Z'], shadeColor: '#28233f', light: ['M-66 -8C-64 -32 -54 -46 -40 -54'], lightWidth: 12, line: 7 });
        // cracks, with the red core behind them
        a.group('cracks', () => {
          a.glow(4, 8, 64, '#ff4a2a', 0.9);
          const d = 'M10 -58L-8 -34L14 -12L-10 12L16 36L2 66M14 -12L34 -20M-10 12L-34 4M16 36L36 44M-8 -34L-28 -42';
          a.line(d, INK, a.match ? 23 : 21); a.line(d, '#ff4a2a', 12); a.line(d, '#ffd24a', 5);
        }, 'data-pivot="0,8"');
        // gold bands with rivets, bent around the ball
        for (const s of [-1, 1]) {
          const way = s > 0 ? [1, 0] : [0, 1];
          a.part(`M${s * 4} -80A40 88 0 0 ${way[0]} ${s * 4} 96A68 88 0 0 ${way[1]} ${s * 4} -80Z`, C.GOLD, { shade: [s > 0 ? 'M0 26L80 -24L100 110L0 110Z' : 'M-100 44L0 34L0 110L-100 110Z'], shadeColor: C.GOLD_DARK });
          for (const [x, y] of [[50, -42], [58, 8], [50, 58]]) a.rivet(s * x, y, 7, C.STEEL);
        }
        a.part('M-34 -76C-20 -84 20 -84 34 -76L40 -58C20 -66 -20 -66 -40 -58Z', C.GOLD, { shade: ['M10 -90L50 -90L50 -50L10 -50Z'], shadeColor: C.GOLD_DARK, line: 5 });
        // the heavy red pin
        rod(a, 'M-30 -90L-58 -88', '#d2323c', 10); a.add(`<circle cx="-86" cy="-86" r="26" fill="none" stroke="${INK}" stroke-width="${a.match ? 29 : 25}"/><circle cx="-86" cy="-86" r="26" fill="none" stroke="#e8404a" stroke-width="13"/>`);
        a.line('M-104 -98C-100 -106 -94 -110 -86 -112', '#ffb0a0', 5);
      });
    },
  },
};
