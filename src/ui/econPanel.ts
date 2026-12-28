/**
 * Developer economy panel: Ctrl+Shift+E. Hidden from players; reads the economy log and exports CSV.
 */
import {
  ECON_ENABLED, IDLE_MS, currentSession, econData, econPaused, resetEcon, setEconPaused, round2,
  type EconData, type ItemRec, type MatchRec,
} from '../stats/econ';
import { h } from './dom';
import { CHEST_IDS, CHESTS, type ChestId } from '../data/chestSettings';
import { ABILITY_NAMES, CHEST_ITEM_IDS, type ChestItemId } from '../data/chestItemSettings';
import { getItem } from '../data/items';
import '../econPanel.css';

const DAY = (t: number) => new Date(t).toLocaleDateString('en-CA'); // 2026-12-27
const TIME = (t: number) => new Date(t).toLocaleTimeString('en-GB', { hour12: false });
const MIN = 60000;
const fmt = (n: number, d = 0) => (Number.isFinite(n) ? n.toLocaleString('en-US', { maximumFractionDigits: d, minimumFractionDigits: 0 }) : '–');
const pct = (n: number) => (Number.isFinite(n) ? `${Math.round(n * 100)}%` : '–');
const mins = (m: number) => (Number.isFinite(m) ? (m >= 90 ? `${fmt(m / 60, 1)} h` : `${fmt(m, 1)} min`) : '–');
const sum = <T>(a: T[], f: (x: T) => number) => a.reduce((s, x) => s + f(x), 0);
const avg = <T>(a: T[], f: (x: T) => number) => (a.length ? sum(a, f) / a.length : NaN);
const matchMin = (m: MatchRec) => (m.end - m.start) / MIN;

// ------------------------------------------------------------------ numbers
interface Scope { label: string; from: number }

function sessionMinutes(d: EconData, from: number, now: number): number {
  let ms = 0;
  for (const s of d.sessions) { const a = Math.max(s.start, from), b = s.end; if (b > a) ms += b - a; }
  return ms / MIN;
}

function scopeStats(d: EconData, from: number, now: number) {
  const ms = d.matches.filter((m) => m.end >= from);
  const inc = d.income.filter((i) => i.t >= from);
  const played = sessionMinutes(d, from, now);
  const inMatch = sum(ms, matchMin);
  const coins = sum(ms, (m) => m.coinsTotal) + sum(inc, (i) => i.coins);
  const xp = sum(ms, (m) => m.xp) + sum(inc, (i) => i.xp);
  const rubies = sum(ms, (m) => m.rubies) + sum(inc, (i) => i.rubies);
  const mCoins = sum(ms, (m) => m.coinsTotal), mXp = sum(ms, (m) => m.xp);
  // time between matches: from one match's end to the next one's start, within the same sitting
  const gaps: number[] = [];
  for (let i = 1; i < ms.length; i++) { const g = ms[i].start - ms[i - 1].end; if (g >= 0 && g < 60 * MIN) gaps.push(g / MIN); }
  return {
    played, inMatch, matches: ms.length, forfeits: ms.filter((m) => m.result === 'forfeit').length, coins, xp, rubies,
    coinsH: coins / (played / 60), xpH: xp / (played / 60),
    coinsHMatch: mCoins / (inMatch / 60), xpHMatch: mXp / (inMatch / 60),
    winRate: ms.filter((m) => m.win).length / ms.length, avgLen: avg(ms, matchMin), gap: avg(gaps, (g) => g),
    perHour: ms.length / (played / 60),
    spent: sum(d.purchases.filter((p) => p.t >= from), (p) => p.coins) + sum(d.upgrades.filter((u) => u.t >= from), (u) => u.coins),
  };
}

function table(head: string[], rows: (string | number)[][], cls = ''): HTMLElement {
  return h('table', { class: `econ-t ${cls}` },
    h('thead', {}, h('tr', {}, ...head.map((c) => h('th', {}, c)))),
    h('tbody', {}, ...(rows.length ? rows.map((r) => h('tr', {}, ...r.map((c) => h('td', {}, String(c))))) : [h('tr', {}, h('td', { colspan: String(head.length), class: 'econ-none' }, 'Nothing logged yet'))])));
}

const itemDetails = (i: ItemRec): string => (i.event === 'ability' ? `${i.ability} ×${i.times}, ${i.amount} ${i.ability === ABILITY_NAMES.natures_mend ? 'HP healed' : 'damage'} (${i.mode})` : i.source ?? '');

function render(body: HTMLElement) {
  const d = econData(), now = Date.now();
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const scopes: Scope[] = [{ label: 'This session', from: currentSession()?.start ?? now }, { label: 'Today', from: today.getTime() }, { label: 'All time', from: 0 }];
  const st = scopes.map((s) => scopeStats(d, s.from, now));
  const row = (label: string, f: (s: ReturnType<typeof scopeStats>) => string) => [label, ...st.map(f)];

  const totals = table(['', ...scopes.map((s) => s.label)], [
    row('Play time (menus included)', (s) => mins(s.played)),
    row('Time in matches', (s) => mins(s.inMatch)),
    row('Matches', (s) => fmt(s.matches)),
    row('Coins earned', (s) => fmt(s.coins)),
    row('XP earned', (s) => fmt(s.xp)),
    row('Rubies earned', (s) => fmt(s.rubies)),
    row('Coins spent (shop + upgrades)', (s) => fmt(s.spent)),
    row('Coins / hour (all play time)', (s) => fmt(s.coinsH)),
    row('XP / hour (all play time)', (s) => fmt(s.xpH)),
    row('Coins / hour (in matches)', (s) => fmt(s.coinsHMatch)),
    row('XP / hour (in matches)', (s) => fmt(s.xpHMatch)),
    row('Forfeits', (s) => fmt(s.forfeits)),
    row('Win rate', (s) => pct(s.winRate)),
    row('Average match length', (s) => mins(s.avgLen)),
    row('Average time between matches', (s) => mins(s.gap)),
    row('Matches / hour', (s) => fmt(s.perHour, 1)),
  ], 'totals');

  const modes = ['bots easy', 'bots medium', 'bots hard', 'boss', 'co-op'] as const;
  const byMode = table(['Mode', 'Matches', 'Win rate', 'Avg length', 'Coins / min', 'Avg coins (win)', 'Avg coins (loss)', 'Avg XP (win)', 'Avg XP (loss)'],
    modes.map((mode) => {
      const ms = d.matches.filter((m) => m.mode === mode), w = ms.filter((m) => m.win), l = ms.filter((m) => !m.win);
      return [mode, fmt(ms.length), pct(w.length / ms.length), mins(avg(ms, matchMin)), fmt(sum(ms, (m) => m.coinsTotal) / sum(ms, matchMin), 1),
        fmt(avg(w, (m) => m.coinsTotal)), fmt(avg(l, (m) => m.coinsTotal)), fmt(avg(w, (m) => m.xp)), fmt(avg(l, (m) => m.xp))];
    }).filter((r) => r[1] !== '0'));

  const bossKeys = [...new Set(d.bosses.map((b) => `${b.coop ? 'co-op ' : ''}${b.bossNo}|${b.boss}`))];
  const bosses = table(['#', 'Boss', 'Attempts', 'Wins', 'Win rate', 'Level at first win', 'Avg level per attempt'],
    bossKeys.map((k) => {
      const list = d.bosses.filter((b) => `${b.coop ? 'co-op ' : ''}${b.bossNo}|${b.boss}` === k), first = list.find((b) => b.win);
      const [no, name] = k.split('|');
      return [no, name, fmt(list.length), fmt(list.filter((b) => b.win).length), pct(list.filter((b) => b.win).length / list.length), first ? String(first.level) : '–', fmt(avg(list, (b) => b.level), 1)];
    }));

  const playedH = st[2].played / 60, nMatches = d.matches.length;
  const mats = [...new Set(d.materials.map((m) => m.material))];
  const materials = table(['Material', 'Type', 'Found', 'Per match', 'Per hour', 'From'],
    mats.map((id) => {
      const list = d.materials.filter((m) => m.material === id), n = sum(list, (m) => m.count);
      const src = [...new Set(list.map((m) => m.source))].map((s) => `${s} ${sum(list.filter((m) => m.source === s), (m) => m.count)}`).join(', ');
      return [list[0].name, list[0].type, fmt(n), fmt(n / nMatches, 2), fmt(n / playedH, 1), src];
    }).concat((['common', 'rare'] as const).map((t) => {
      const n = sum(d.materials.filter((m) => m.type === t), (m) => m.count);
      return [`All ${t}`, t, fmt(n), fmt(n / nMatches, 2), fmt(n / playedH, 1), ''];
    })));

  const other = table(['Income source', 'Times', 'Coins', 'XP', 'Rubies'],
    [...new Set(d.income.map((i) => i.source))].map((s) => { const l = d.income.filter((i) => i.source === s); return [s, fmt(l.length), fmt(sum(l, (i) => i.coins)), fmt(sum(l, (i) => i.xp)), fmt(sum(l, (i) => i.rubies))]; }));

  const used = d.matches.filter((m) => m.weaponUses), total = (id: string) => sum(used, (m) => m.weaponUses![id] ?? 0);
  const weapons = table(['Weapon', 'Times used', 'Matches used in', 'Per match used in', 'Win rate when used'],
    [...new Set(used.flatMap((m) => Object.keys(m.weaponUses!)))].sort((a, b) => total(b) - total(a)).map((id) => {
      const l = used.filter((m) => m.weaponUses![id]);
      return [id, fmt(total(id)), fmt(l.length), fmt(total(id) / l.length, 1), pct(l.filter((m) => m.win).length / l.length)];
    }));

  const lost = d.matches.filter((m) => !m.win);
  const rules = table(['Loss / forfeit reward rule', 'Losses', 'Forfeits', 'Coins', 'XP', 'Avg coins', 'Avg length'],
    [...new Set(lost.map((m) => m.rewardReason ?? 'normal'))].map((r) => {
      const l = lost.filter((m) => (m.rewardReason ?? 'normal') === r);
      return [r, fmt(l.filter((m) => m.result !== 'forfeit').length), fmt(l.filter((m) => m.result === 'forfeit').length), fmt(sum(l, (m) => m.coinsTotal)), fmt(sum(l, (m) => m.xp)), fmt(avg(l, (m) => m.coinsTotal), 1), mins(avg(l, matchMin))];
    }));

  const chests = table(['Date', 'Time', 'Chest', 'Rewards'], d.chests.slice(-12).reverse().map((c) => [DAY(c.t), TIME(c.t), CHESTS.chests[c.chest as ChestId]?.name ?? c.chest, c.rewards.join(', ')]));

  const items = table(['Date', 'Time', 'Item', 'Event', 'Details'], d.items.slice(-14).reverse().map((i) => [DAY(i.t), TIME(i.t), i.item, i.event, itemDetails(i)]));
  const abilities = table(['Ability', 'Matches', 'Times triggered', 'HP healed / damage dealt'],
    [...new Set(d.items.map((i) => i.ability ?? ''))].filter(Boolean).map((a) => { const l = d.items.filter((i) => i.ability === a); return [a, fmt(l.length), fmt(sum(l, (i) => i.times ?? 0)), fmt(sum(l, (i) => i.amount ?? 0))]; }));

  const counts = h('p', { class: 'econ-note' },
    `${fmt(d.purchases.length)} purchases (${fmt(sum(d.purchases, (p) => p.coins))} coins, ${fmt(sum(d.purchases, (p) => p.rubies))} rubies) · `
    + `${fmt(d.upgrades.length)} upgrades (${fmt(sum(d.upgrades, (u) => u.coins))} coins) · ${fmt(d.levels.length)} level ups · ${fmt(d.sessions.length)} sessions`
    + ` · a session ends after ${IDLE_MS / MIN} minutes without input`);

  body.replaceChildren(
    h('h4', {}, 'Totals'), totals,
    h('h4', {}, 'By mode and bot difficulty'), byMode,
    h('h4', {}, 'Loss rewards'), rules,
    h('h4', {}, 'Bosses'), bosses,
    h('h4', {}, 'Weapons used'), weapons,
    h('h4', {}, 'Materials'), materials,
    h('h4', {}, `Chests opened (${fmt(d.chests.length)}, latest first)`), chests,
    h('h4', {}, 'Chest item abilities'), abilities,
    h('h4', {}, `Chest items (${fmt(d.items.length)}, latest first)`), items,
    h('h4', {}, 'Other income'), other,
    counts);
}

// ------------------------------------------------------------------ CSV
const cell = (v: unknown): string => {
  const s = v === undefined || v === null ? '' : String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const matText = (m: Record<string, number>) => Object.entries(m).map(([k, n]) => `${k} ${n}`).join(', ');

export function econCsv(d: EconData = econData()): Record<string, string> {
  const csv = (head: string[], rows: unknown[][]) => [head, ...rows].map((r) => r.map(cell).join(',')).join('\r\n') + '\r\n';
  return {
    'matches.csv': csv(['date', 'startTime', 'endTime', 'durationMinutes', 'mode', 'map', 'race', 'result', 'rewardReason', 'coinsTotal', 'coinsBase', 'coinsPerformance', 'coinsStreakBonus', 'coinsOtherBonus', 'xp', 'rubies', 'key', 'materials', 'damageDealt', 'damageTaken', 'shots', 'knockouts', 'turns', 'winStreakBefore', 'weaponsUsed'],
      d.matches.map((m) => [DAY(m.start), TIME(m.start), TIME(m.end), round2(matchMin(m)), m.mode, m.map, m.race, m.result ?? (m.win ? 'win' : 'loss'), m.rewardReason ?? 'normal', m.coinsTotal, m.coinsBase, m.coinsPerformance, m.coinsStreakBonus, m.coinsOtherBonus, m.xp, m.rubies, m.key ?? '', matText(m.materials), m.damageDealt, m.damageTaken, m.shots, m.knockouts, m.turns, m.winStreakBefore, matText(m.weaponUses ?? {})])),
    'sessions.csv': csv(['date', 'startTime', 'endTime', 'totalMinutes'], d.sessions.map((s) => [DAY(s.start), TIME(s.start), TIME(s.end), round2((s.end - s.start) / MIN)])),
    'purchases.csv': csv(['date', 'time', 'item', 'category', 'priceCoins', 'priceRubies', 'playerLevel', 'minutesPlayed'], d.purchases.map((p) => [DAY(p.t), TIME(p.t), p.item, p.category, p.coins, p.rubies, p.level, p.minutesPlayed])),
    'income.csv': csv(['date', 'time', 'source', 'coins', 'xp', 'rubies'], d.income.map((i) => [DAY(i.t), TIME(i.t), i.source, i.coins, i.xp, i.rubies])),
    'boss_attempts.csv': csv(['date', 'time', 'bossNumber', 'boss', 'coop', 'playerLevel', 'weapons', 'mask', 'artifact', 'totalUpgradeLevels', 'result', 'turns', 'damageDealt', 'damageTaken'],
      d.bosses.map((b) => [DAY(b.t), TIME(b.t), b.bossNo, b.boss, b.coop ? 'yes' : 'no', b.level, b.weapons.join('; '), b.mask, b.artifact, b.upgradeLevels, b.win ? 'win' : 'loss', b.turns, b.damageDealt, b.damageTaken])),
    'materials.csv': csv(['date', 'time', 'material', 'type', 'count', 'source'], d.materials.map((m) => [DAY(m.t), TIME(m.t), m.name, m.type, m.count, m.source])),
    'upgrades.csv': csv(['date', 'time', 'kind', 'item', 'levelReached', 'success', 'coinsSpent', 'rubiesSpent', 'materialsSpent'],
      d.upgrades.map((u) => [DAY(u.t), TIME(u.t), u.kind, u.item, u.level, u.success ? 'yes' : 'no', u.coins, u.rubies, matText(u.materials)])),
    'chests.csv': csv(['date', 'time', 'chest', 'rewards', 'coins', 'rubies'], d.chests.map((c) => [DAY(c.t), TIME(c.t), c.chest, c.rewards.join('; '), c.coins, c.rubies])),
    'chest_items.csv': csv(['date', 'time', 'item', 'event', 'source', 'ability', 'timesTriggered', 'amount', 'mode'], d.items.map((i) => [DAY(i.t), TIME(i.t), i.item, i.event, i.source, i.ability, i.times, i.amount, i.mode])),
    'levels.csv': csv(['date', 'time', 'newLevel', 'minutesPlayed'], d.levels.map((l) => [DAY(l.t), TIME(l.t), l.level, l.minutesPlayed])),
  };
}

function download(name: string, text: string) {
  // UTF-8 mark first, so Excel reads the file as UTF-8
  const url = URL.createObjectURL(new Blob(['\ufeff' + text], { type: 'text/csv;charset=utf-8' }));
  const a = h('a', { href: url, download: name }) as HTMLAnchorElement;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

// ------------------------------------------------------------------ panel
let open: (() => void) | null = null;

let addKey: (id: ChestId) => void = () => {};
let itemTool: ItemTool = () => {};

export function toggleEconPanel(): void {
  if (open) { open(); return; }
  const body = h('div', { class: 'econ-body' });
  const pause = h('button', { class: 'econ-btn' }) as HTMLButtonElement;
  const setPauseText = () => { pause.textContent = econPaused() ? 'Resume logging' : 'Pause logging'; panel.classList.toggle('paused', econPaused()); };
  pause.addEventListener('click', () => { setEconPaused(!econPaused()); setPauseText(); render(body); });
  const reset = h('button', { class: 'econ-btn danger' }, 'Reset stats') as HTMLButtonElement;
  let armed = 0;
  reset.addEventListener('click', () => {
    if (!armed) { armed = window.setTimeout(() => { armed = 0; reset.textContent = 'Reset stats'; }, 4000); reset.textContent = 'Click again to delete all stats'; return; }
    clearTimeout(armed); armed = 0; reset.textContent = 'Reset stats';
    resetEcon(); render(body);
  });
  const exp = h('button', { class: 'econ-btn' }, 'Export CSV') as HTMLButtonElement;
  exp.addEventListener('click', () => {
    // one file after another: browsers block a burst of downloads
    Object.entries(econCsv()).forEach(([name, text], i) => setTimeout(() => download(name, text), i * 250));
  });
  const close = h('button', { class: 'econ-x', title: 'Close (Esc)', 'aria-label': 'Close' }, '×');
  const panel = h('div', { class: 'econ', role: 'dialog', 'aria-label': 'Economy stats' },
    h('div', { class: 'econ-head' }, h('b', {}, 'Economy stats'), h('span', { class: 'econ-dev' }, 'dev only · Ctrl+Shift+E, F9 or type econ'), h('span', { class: 'econ-paused' }, 'logging paused'), close),
    h('div', { class: 'econ-keys' }, h('span', {}, 'Add a chest key:'), ...CHEST_IDS.map((id) => h('button', { class: 'econ-btn', 'data-key': id, onclick: () => addKey(id) }, `+1 ${CHESTS.chests[id].name}`))),
    h('div', { class: 'econ-keys' }, h('span', {}, 'Give a chest item:'), ...CHEST_ITEM_IDS.map((id) => h('button', { class: 'econ-btn', 'data-give': id, onclick: () => itemTool(id, 'give') }, getItem(id)!.name))),
    h('div', { class: 'econ-keys' }, h('span', {}, 'Set its timer to 1 minute:'), ...CHEST_ITEM_IDS.map((id) => h('button', { class: 'econ-btn', 'data-minute': id, onclick: () => itemTool(id, 'minute') }, getItem(id)!.name))),
    body,
    h('div', { class: 'econ-foot' }, exp, pause, reset));
  setPauseText();
  render(body);
  document.body.append(panel);
  const timer = window.setInterval(() => render(body), 2000);
  const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { e.stopImmediatePropagation(); e.preventDefault(); shut(); } };
  const shut = () => { clearInterval(timer); panel.remove(); window.removeEventListener('keydown', esc, true); open = null; };
  close.addEventListener('click', shut);
  window.addEventListener('keydown', esc, true);
  open = shut;
}

/**
 * Opens and closes the panel. Some browsers and apps keep Ctrl+Shift+E for themselves, so there are
 * backups: Ctrl+Alt+E, F9, typing "econ" anywhere outside a text field, or adding ?econ to the address.
 */
/** Testing: give the player a chest item, or let the one they have run out in a minute. */
export type ItemTool = (id: ChestItemId, what: 'give' | 'minute') => void;

/** `onAddKey` gives the player a chest key, for testing. */
export function installEconPanel(onAddKey: (id: ChestId) => void, onItem: ItemTool): void {
  if (!ECON_ENABLED) return;
  addKey = onAddKey; itemTool = onItem;
  let typed = '';
  window.addEventListener('keydown', (e) => {
    const key = e.code === 'KeyE' || e.key.toLowerCase() === 'e';
    if ((e.ctrlKey && (e.shiftKey || e.altKey) && key) || e.key === 'F9') {
      e.preventDefault(); e.stopImmediatePropagation(); toggleEconPanel(); return;
    }
    const t = e.target as HTMLElement | null;
    if (e.ctrlKey || e.altKey || e.metaKey || e.key.length !== 1 || t?.closest?.('input, textarea, [contenteditable]')) return;
    typed = (typed + e.key.toLowerCase()).slice(-4);
    if (typed === 'econ') { typed = ''; toggleEconPanel(); }
  }, true);
  if (/[?&]econ\b/.test(location.search) || /econ/.test(location.hash)) setTimeout(toggleEconPanel, 300);
}
