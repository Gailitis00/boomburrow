/** Close range weapons. All coordinates: flat, pointing right, grip at (0,0), light from above. */
import { INK, TILT } from './lib.mjs';

const TEAL = ['#5fe0cf', '#1fa39c', '#11687c'], TEAL_DARK = '#1d4a72';
const GOLD = ['#ffe27a', '#f2a933', '#c06a34'], GOLD_DARK = '#a04c3c';
const RED = ['#ff6a52', '#d2323c', '#94204a'], RED_DARK = '#74184a';
const IRON = ['#8b8fae', '#5a5a80', '#3c3a60'], IRON_DARK = '#322c52';

export default {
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
    meta: { name: "Dragon's Breath", tier: 'epic', muzzle: '150,-32' },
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
