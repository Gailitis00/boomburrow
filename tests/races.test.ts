import { describe, expect, it } from 'vitest';
import { getRace, RACES } from '../src/data/races';
import { priceLines, raceButtons } from '../src/ui/races';

const pictures = Object.keys(import.meta.glob('../src/assets/races/icons/*.svg'));

describe('races screen', () => {
  const dragon = getRace('wyrmling');
  it('has a picture for every note', () => {
    for (const r of RACES) for (const k of r.perks) expect(pictures).toContain(`../src/assets/races/icons/${k.icon}.svg`);
  });
  it('says SELECTED for the current race and PLAY AS for the others, which only works once unlocked', () => {
    expect(raceButtons(dragon, 'active')).toEqual({ owned: true, canBuy: false, canPlay: false, play: 'SELECTED' });
    expect(raceButtons(dragon, 'owned')).toEqual({ owned: true, canBuy: false, canPlay: true, play: 'PLAY AS WYRMLING' });
    for (const st of ['ok', 'level', 'funds'] as const) expect(raceButtons(dragon, st)).toMatchObject({ owned: false, canPlay: false, canBuy: st === 'ok' });
  });
  it('marks the part of the price the player cannot pay', () => {
    expect(priceLines(dragon, { coins: 4500, gems: 11 })).toEqual([{ kind: 'coins', amount: 4500, enough: true }, { kind: 'gems', amount: 12, enough: false }]);
    expect(priceLines(getRace('burrower'), { coins: 0, gems: 0 })).toEqual([]);
  });
});
