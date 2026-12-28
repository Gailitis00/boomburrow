/** Admin menu (testing aid in Settings): set coins, gems, level and materials, and choose which weapons, masks and artifacts you own. */
import { ITEMS, isWeapon, maxUses, SPECIALS, startUses } from '../data/items';
import { MAX_LEVEL, owns, weaponUses } from '../rpg/progression';
import { BOSS_NODES } from '../data/bosses';
import { COOP_NODES } from '../data/coop';
import { grantTimed, grantTimedMask, QUICKBAR_MAX } from '../rpg/shop';
import { CHEST_IDS, CHESTS } from '../data/chestSettings';
import { refreshTokens } from '../rpg/tokens';
import { h, toast } from './dom';
import { iconURL } from '../render/icons';
import type { AppCtx } from './context';
import type { Item } from '../data/types';

const ALWAYS = new Set(['bazooka', 'wrench', 'grapple']);

const ADMIN_PASSWORD = '1234567890';
/** unlocked once per page load */
let adminUnlocked = false;

/** Admin menu, behind a password. */
export function adminPanel(ctx: AppCtx): HTMLElement {
  if (adminUnlocked) return adminTools(ctx);
  const box = h('div', { class: 'admin-lock' });
  const pw = h('input', { type: 'password', placeholder: 'Password', class: 'admin-pw', autocomplete: 'off' }) as HTMLInputElement;
  const msg = h('small', { class: 'admin-pw-msg' });
  const tryOpen = () => {
    if (pw.value === ADMIN_PASSWORD) { adminUnlocked = true; box.replaceWith(adminTools(ctx)); return; }
    msg.textContent = 'Wrong password.'; pw.value = ''; pw.focus();
  };
  pw.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') tryOpen(); });
  box.append(h('h4', {}, '🔒 Admin menu'), h('div', { class: 'admin-lock-row' }, pw, h('button', { class: 'btn small', onclick: tryOpen }, 'Unlock')), msg);
  return box;
}

function adminTools(ctx: AppCtx): HTMLElement {
  const p = ctx.profile;
  const num = (label: string, value: number, min: number, max: number) => {
    const input = h('input', { type: 'number', value: String(value), min: String(min), max: String(max), class: 'admin-num' }) as HTMLInputElement;
    return { row: h('label', { class: 'admin-field' }, h('span', {}, label), input), get: () => Math.max(min, Math.min(max, Math.floor(Number(input.value) || 0))) };
  };
  const coins = num('Coins', p.coins, 0, 99_999_999);
  const gems = num('Gems', p.gems, 0, 999_999);
  const level = num('Level', p.level, 1, MAX_LEVEL);
  const tk = refreshTokens(p);
  const battleTk = num('Battle tokens', tk.battle, 0, 99);
  const coopTk = num('Co-op tokens', tk.coop ?? 0, 0, 9);
  const points = num('Stat points', p.statPoints, 0, 999);
  const spent = () => p.allocated.hp + p.allocated.armor + p.allocated.damage;
  /** every point a max-level character would have earned (3 a level), minus what is already spent */
  const allPoints = () => Math.max(0, (MAX_LEVEL - 1) * 3 - spent());
  const keyFields = CHEST_IDS.map((id) => ({ id, f: num(`${CHESTS.chests[id].name} keys`, p.keys[id], 0, 999) }));
  const specials = SPECIALS.map((it) => ({ it, f: num(it.name, p.specials[it.id] ?? 0, 0, 99) }));
  // materials: one number field each, plus a button that fills them all
  const mats = ITEMS.filter((i) => i.category === 'material').map((it) => ({ it, f: num(it.name, p.materials[it.id] ?? 0, 0, 9999) }));
  const matGroup = h('div', { class: 'admin-group' },
    h('div', { class: 'admin-gh' }, h('b', {}, 'Materials'),
      h('button', { class: 'btn small', onclick: () => { for (const m of mats) (m.f.row.querySelector('input') as HTMLInputElement).value = '99'; toast('All materials set to 99. Press Apply to save.', 'info'); } }, 'Add all materials (99 each)'),
      h('button', { class: 'btn small', onclick: () => { for (const m of mats) (m.f.row.querySelector('input') as HTMLInputElement).value = '0'; } }, 'None')),
    h('div', { class: 'admin-fields' }, ...mats.map((m) => h('div', { class: 'admin-mat' }, h('img', { src: iconURL(m.it, 40), alt: '' }), m.f.row))));
  const allBosses = h('input', { type: 'checkbox', checked: !!p.settings.allBosses }) as HTMLInputElement;

  type Row = { it: Item; box: HTMLInputElement; uses?: HTMLSelectElement };
  const rows: Row[] = [];
  const itemRow = (it: Item) => {
    const box = h('input', { type: 'checkbox', checked: owns(p, it.id), disabled: ALWAYS.has(it.id) }) as HTMLInputElement;
    let uses: HTMLSelectElement | undefined;
    if (isWeapon(it) && it.weapon.uses !== -1) {
      const cur = owns(p, it.id) ? weaponUses(p, it.id) : startUses(it);
      uses = h('select', { class: 'admin-uses', title: 'Uses per battle' }, ...Array.from({ length: maxUses(it) }, (_, i) => i + 1).filter((n) => n >= startUses(it)).map((n) => h('option', { value: String(n), selected: n === cur }, `×${n}`))) as HTMLSelectElement;
    }
    rows.push({ it, box, uses });
    return h('label', { class: 'admin-item', title: it.name }, box, h('img', { src: iconURL(it, 48), alt: '' }), h('span', {}, it.name + (it.chestOnly ? ` (${CHESTS.exclusiveHours}h)` : it.timedHours ? ' (24h)' : '')), uses ?? '');
  };
  const group = (title: string, items: Item[]) => {
    const list = h('div', { class: 'admin-list' }, ...items.map(itemRow));
    const all = (on: boolean) => () => { for (const r of rows) if (items.includes(r.it) && !r.box.disabled) r.box.checked = on; };
    return h('div', { class: 'admin-group' }, h('div', { class: 'admin-gh' }, h('b', {}, title), h('button', { class: 'btn small', onclick: all(true) }, 'All'), h('button', { class: 'btn small', onclick: all(false) }, 'None')), list);
  };

  const apply = () => {
    p.coins = coins.get(); p.gems = gems.get();
    if (level.get() !== p.level) { p.level = level.get(); p.xp = 0; }
    p.tokens.battle = battleTk.get(); p.tokens.coop = coopTk.get(); p.tokens.battleAt = Date.now();
    p.statPoints = points.get();
    for (const k of keyFields) p.keys[k.id] = k.f.get();
    for (const s of specials) { if (s.f.get()) p.specials[s.it.id] = s.f.get(); else delete p.specials[s.it.id]; }
    for (const m of mats) p.materials[m.it.id] = m.f.get();
    if (allBosses.checked) p.settings.allBosses = true; else delete p.settings.allBosses;
    for (const { it, box, uses } of rows) {
      const want = box.checked || ALWAYS.has(it.id);
      if (want && ALWAYS.has(it.id) && p.inventory[it.id]?.replacedBy) continue; // upgraded at the Workbench: keep the upgrade
      if (want) {
        if (!owns(p, it.id)) {
          if (it.chestOnly) grantTimed(p, it.id, CHESTS.exclusiveHours);
          else if (it.timedHours) grantTimedMask(p, it.id, it.timedHours);
          else p.inventory[it.id] = { itemId: it.id };
          if (isWeapon(it) && !p.loadout.quickBar.includes(it.id) && p.loadout.quickBar.length < QUICKBAR_MAX) p.loadout.quickBar.push(it.id);
        }
        if (uses) p.inventory[it.id].uses = Number(uses.value);
      } else if (p.inventory[it.id]) {
        delete p.inventory[it.id];
        p.loadout.quickBar = p.loadout.quickBar.filter((id) => id !== it.id);
        if (p.loadout.mask === it.id) p.loadout.mask = null;
        if (p.loadout.artifact === it.id) p.loadout.artifact = null;
      }
    }
    ctx.save(); ctx.refresh();
    toast('Admin changes applied', 'ok');
  };

  return h('details', { class: 'admin' },
    h('summary', {}, 'Admin menu'),
    h('div', { class: 'admin-fields' }, coins.row, gems.row, level.row, battleTk.row, coopTk.row, points.row),
    h('div', { class: 'admin-unlocks' },
      h('label', { class: 'admin-check' }, allBosses, h('span', {}, 'Unlock all bosses (solo and co-op, any level)')),
      h('button', { class: 'btn small', onclick: () => {
        for (const n of BOSS_NODES) p.progress[n.id] = Math.max(1, p.progress[n.id] ?? 0);
        for (const n of COOP_NODES) p.progress[n.id] = Math.max(1, p.progress[n.id] ?? 0);
        allBosses.checked = true; toast('All bosses marked as beaten. Press Apply to save.', 'info');
      } }, 'Mark all bosses beaten'),
      h('button', { class: 'btn small', onclick: () => { (points.row.querySelector('input') as HTMLInputElement).value = String(allPoints()); toast(`Stat points set to ${allPoints()}. Press Apply to save.`, 'info'); } }, 'Unlock all stat points')),
    h('div', { class: 'admin-group' }, h('div', { class: 'admin-gh' }, h('b', {}, 'Chest keys'), h('button', { class: 'btn small', onclick: () => { for (const k of keyFields) (k.f.row.querySelector('input') as HTMLInputElement).value = '5'; } }, '5 of each')), h('div', { class: 'admin-fields' }, ...keyFields.map((k) => k.f.row))),
    matGroup,
    h('div', { class: 'admin-group' }, h('div', { class: 'admin-gh' }, h('b', {}, 'Special weapons (single-use, from chests)')), h('div', { class: 'admin-fields' }, ...specials.map((s) => s.f.row))),
    group('Weapons', ITEMS.filter((i) => i.category === 'weapon' && !i.special)),
    group('Masks', ITEMS.filter((i) => i.category === 'mask')),
    group('Artifacts', ITEMS.filter((i) => i.category === 'artifact')),
    h('div', { class: 'btn-row' }, h('button', { class: 'btn green', onclick: apply }, 'Apply')),
  );
}
