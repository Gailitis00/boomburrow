import { describe, expect, it } from 'vitest';
import { getItem, ITEMS } from '../src/data/items';
import { newProfile } from '../src/rpg/profile';
import { buy, buyState, equip, gemPrice, shopPrice } from '../src/rpg/shop';
import { itemsFor, sheetButtons, PER_SHELF, shelfColumns, type ShopTab, usesBadge } from '../src/ui/shop';

const item = (id: string) => getItem(id)!;
const player = (coins: number, gems: number, level = 10) => Object.assign(newProfile(), { coins, gems, level });

describe('shop prices', () => {
  it('can be paid in coins or in gems (100 coins = 1 gem, rounded up), never both', () => {
    expect(gemPrice(350)).toBe(4);
    const a = player(600, 6), b = player(600, 6);
    expect(buy(a, 'panama', 'coins').ok).toBe(true);
    expect([a.coins, a.gems]).toEqual([0, 6]);
    expect(buy(b, 'panama', 'gems').ok).toBe(true);
    expect([b.coins, b.gems]).toEqual([600, 0]);
    for (const i of ITEMS) if (!i.shopHidden) expect(i.cost.gems, i.id).toBeUndefined();
  });
  it('refuses the currency the player is short of and takes nothing', () => {
    const p = player(599, 6);
    expect(buyState(p, item('panama'))).toBe('ok');
    expect(buy(p, 'panama', 'coins')).toEqual({ ok: false, msg: 'Not enough coins.' });
    expect([p.coins, p.gems, !!p.inventory.panama]).toEqual([599, 6, false]);
    p.gems = 5;
    expect(buyState(p, item('panama'))).toBe('funds');
    expect(buy(p, 'panama', 'gems').ok).toBe(false);
  });
  it('charges gems for another use of a weapon too', () => {
    const p = player(0, 8);
    expect(shopPrice(item('shotgun'))).toBe(350);
    p.inventory.shotgun = { itemId: 'shotgun', uses: 1 };
    expect(buy(p, 'shotgun', 'gems').ok).toBe(true);
    expect([p.gems, usesBadge(item('shotgun'), p)]).toEqual([4, '2/4']);
  });
});

describe('shop screen', () => {
  it('has 3 items on a shelf and scrolls the rest', () => {
    expect(PER_SHELF).toBe(3);
    expect(['close_range', 'long_range', 'mask', 'artifact'].map((t) => shelfColumns(itemsFor(t as ShopTab).length))).toEqual([3, 3, 3, 3]);
    expect(shelfColumns(itemsFor('special').length)).toBe(7);
  });
  it('sells the same items as before, cheapest first', () => {
    expect(itemsFor('close_range').map((i) => i.id)).toEqual(['wrench', 'shotgun', 'sawed_off', 'hammer']);
    expect(itemsFor('mask').map((i) => i.id)).toEqual(['panama', 'horned_helm', 'medic_cap', 'gas_mask', 'tactician_visor', 'storm_crown']);
    expect(itemsFor('artifact').map((i) => i.id)).toEqual(['wind_feather', 'heavy_core', 'thorn_idol', 'vampire_fang', 'shadow_eye']);
  });
  it('offers the right buttons', () => {
    const p = player(1e5, 1e3);
    expect(sheetButtons(item('panama'), p)).toEqual({ owned: false, upgrade: false, wear: null, buy: 'first', level: null });
    buy(p, 'panama'); buy(p, 'wind_feather');
    expect(sheetButtons(item('panama'), p)).toMatchObject({ owned: true, wear: 'WEAR', buy: null });
    expect(sheetButtons(item('wind_feather'), p).wear).toBe('HOLD');
    equip(p, 'panama');
    expect(sheetButtons(item('panama'), p).wear).toBe('TAKE OFF');
    expect(sheetButtons(item('wrench'), p)).toMatchObject({ owned: true, upgrade: true, wear: null, buy: null });
    expect(sheetButtons(item('grenade'), p)).toMatchObject({ owned: true, upgrade: false, buy: 'more' });
    p.level = 1;
    expect(sheetButtons(item('storm_crown'), p).level).toBe(5);
  });
});
