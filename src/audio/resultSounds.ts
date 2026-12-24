/**
 * Sounds of the victory and defeat screens: src/assets/sounds/results/<name>.mp3, .wav or .ogg.
 * Swap a file for another with the same name to change a sound. The originals are made by tools/results/sounds.py.
 */
import { synth } from './synth';

const FILES = import.meta.glob<string>('../assets/sounds/results/*.{mp3,wav,ogg}', { eager: true, query: '?url', import: 'default' });
const URLS = Object.fromEntries(Object.entries(FILES).map(([path, url]) => [path.split('/').pop()!.replace(/\.\w+$/, ''), url]));

export type ResultSound = 'banner-slam' | 'hero-pop' | 'star' | 'coin-fly' | 'coin-tick' | 'xp-tick' | 'stamp' | 'xp-sweep' | 'level-up'
  | 'badge' | 'card-deal' | 'card-flip' | 'buttons' | 'defeat-drop' | 'dizzy' | 'so-close';

/** `rate` 2 is an octave higher. */
export function resultSound(name: ResultSound, volume = 1, rate = 1): void { if (URLS[name]) synth.playFile(URLS[name], volume, rate); }
export const preloadResultSounds = (): void => synth.preloadFiles(Object.values(URLS));
