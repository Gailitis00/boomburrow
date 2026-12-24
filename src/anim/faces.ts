/**
 * The extra faces, drawn once on the template's fixed eye positions, so they fit every character.
 * They go into the eyes group in place of the normal eyes. The lids take the character's own lid colours,
 * and the tired eyes keep the character's own pupils.
 */
import type { Face } from './characterAnim';

const INK = '#2a1a2e';
const NEAR = 'M104 129C103 111 117 100 135 100C154 100 166 112 166 129C166 145 153 155 136 155C118 155 105 145 104 129Z';
const FAR = 'M165 127C164 112 171 100 183 100C195 100 202 111 202 125C202 139 195 148 184 148C173 148 166 140 165 127Z';
const line = (d: string, w: number) => `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${w}"/>`;
const outlines = line(FAR, 4) + line(NEAR, 4);

/** inner ends up, outer ends down */
const worriedBrows = `<path d="M101 119C98 114 100 109 105 107C122 104 138 97 151 88C156 86 160 91 157 96C145 109 124 118 106 121C104 121 102 121 101 119Z" fill="${INK}"/>
<path d="M201 113C204 110 203 105 199 102C190 98 183 93 176 87C172 85 168 89 170 94C177 104 187 111 196 115C198 116 200 115 201 113Z" fill="${INK}"/>`;

/** the lid colours of the open eyes, and of the shut ones */
interface Lids { near: string; far: string; skin: string; skinFar: string }
// one step lighter than the open eyes' lids, so the lines on them can be read
const shut = (c: Lids) => `<path d="${FAR}" fill="${c.skinFar}"/><path d="${NEAR}" fill="${c.skin}"/>`;
/** eyes resting shut */
const closedLines = line('M108 136C120 149 150 150 163 135', 6) + line('M168 133C175 143 192 143 199 130', 6);

/** Markup for a face, or null for the normal eyes. `pupils` is the character's own pupils group. */
export function faceMarkup(face: Face, lids: Lids, pupils: string): string | null {
  switch (face) {
    case 'normal': return null;
    // a normal blink keeps the character's own brows, so none are drawn here
    case 'blink': return shut(lids) + outlines + closedLines;
    case 'tiredBlink': return shut(lids) + outlines + closedLines + worriedBrows;
    case 'hurt': return shut(lids) + outlines
      + line('M111 121L150 134L114 147', 8) + line('M197 119L172 132L195 143', 8) + worriedBrows;
    // eyes squeezed shut with joy
    case 'happy': return shut(lids) + outlines + line('M112 138C118 118 148 117 158 136', 8) + line('M173 133C178 115 193 115 197 130', 8);
    // spirals
    case 'dizzy': return `<path d="${FAR}" fill="#fff"/><path d="${NEAR}" fill="#fff"/>` + outlines
      + line('M136 129C139 125 144 129 142 134C139 141 128 140 126 131C124 119 137 112 146 117C156 123 156 138 147 145', 5)
      + line('M184 126C187 123 190 127 188 131C185 136 178 133 177 126C177 116 187 111 193 118C197 124 196 134 190 139', 5) + worriedBrows;
    case 'tired': return `<defs><clipPath id="face-near"><path d="${NEAR}"/></clipPath><clipPath id="face-far"><path d="${FAR}"/></clipPath></defs>
<path d="${FAR}" fill="#fff"/><path d="${NEAR}" fill="#fff"/><g transform="translate(-2 5)">${pupils}</g>
<g clip-path="url(#face-near)"><path d="M96 90H172V126C150 126 122 131 96 142Z" fill="${lids.near}"/>${line('M172 126C150 126 122 131 96 142', 6)}</g>
<g clip-path="url(#face-far)"><path d="M160 90H208V138C196 129 180 125 160 125Z" fill="${lids.far}"/>${line('M160 125C180 125 196 129 208 138', 6)}</g>` + outlines + worriedBrows;
  }
}
/** Parts of the normal eyes that stay visible with this face. */
export const keepsOwnBrows = (face: Face): boolean => face === 'normal' || face === 'blink';
