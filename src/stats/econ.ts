/**
 * Hidden economy stats logger (developer tool).
 *
 * The game calls it with events (matchStart, matchEnd, purchase, income, upgrade, levelUp); it keeps
 * plain records in localStorage and never changes the game. Every call is cheap and does nothing when
 * logging is off, paused, or there is no browser storage (tests, tools).
 * To strip it from a release build, set ECON_ENABLED to false: every call becomes a no-op and the
 * dev panel can't be opened.
 */
export const ECON_ENABLED = true;

const KEY = 'boomburrow.econ.v1';
/** A session ends after this long without any input. */
export const IDLE_MS = 5 * 60 * 1000;

export type MatchMode = 'bots easy' | 'bots medium' | 'bots hard' | 'boss' | 'co-op';

export interface MatchRec {
  start: number; end: number; mode: MatchMode; map: string; race: string; win: boolean;
  /** 'forfeit' when the player gave up; older records have none */
  result?: 'win' | 'loss' | 'forfeit';
  /** which reward rule decided the payout */
  rewardReason?: string;
  /** total = base + performance + streak. `coinsOtherBonus` was the old first win of the day: 0 since then */
  coinsTotal: number; coinsBase: number; coinsPerformance: number; coinsStreakBonus: number; coinsOtherBonus: number;
  xp: number; rubies: number; materials: Record<string, number>;
  damageDealt: number; damageTaken: number; shots: number; knockouts: number; turns: number; winStreakBefore: number;
  /** chest key that dropped, if any */
  key?: string;
  /** how often the player used each weapon; older records have none */
  weaponUses?: Record<string, number>;
}
export interface SessionRec { start: number; end: number }
export interface PurchaseRec { t: number; item: string; category: string; coins: number; rubies: number; level: number; minutesPlayed: number }
export interface IncomeRec { t: number; source: string; coins: number; xp: number; rubies: number }
export interface BossRec {
  t: number; boss: string; bossNo: number; coop: boolean; level: number; weapons: string[]; mask: string; artifact: string;
  upgradeLevels: number; win: boolean; turns: number; damageDealt: number; damageTaken: number;
}
export interface MaterialRec { t: number; material: string; name: string; type: 'common' | 'rare'; count: number; source: string }
export interface UpgradeRec { t: number; kind: 'workbench' | 'forge'; item: string; level: number; success: boolean; coins: number; rubies: number; materials: Record<string, number> }
export interface LevelRec { t: number; level: number; minutesPlayed: number }

/** One chest opened. `coins` and `rubies` are in the income log too. */
export interface ChestRec { t: number; chest: string; rewards: string[]; coins: number; rubies: number }

/** What happened to a chest-only mask or artifact. An ability is logged once per match and ability, with how often it went off. */
export interface ItemRec {
  t: number; item: string; event: 'received' | 'equipped' | 'expired' | 'ability';
  /** received: which chest, or the dev panel */
  source?: string;
  ability?: string; times?: number; /** HP healed or damage dealt */ amount?: number; mode?: MatchMode;
}

export interface EconData {
  v: 1;
  paused: boolean;
  matches: MatchRec[]; sessions: SessionRec[]; purchases: PurchaseRec[]; income: IncomeRec[];
  bosses: BossRec[]; materials: MaterialRec[]; upgrades: UpgradeRec[]; levels: LevelRec[]; chests: ChestRec[]; items: ItemRec[];
}

const empty = (): EconData => ({ v: 1, paused: false, matches: [], sessions: [], purchases: [], income: [], bosses: [], materials: [], upgrades: [], levels: [], chests: [], items: [] });

const store = (): Storage | null => {
  if (!ECON_ENABLED) return null;
  try { return typeof localStorage === 'undefined' ? null : localStorage; } catch { return null; }
};

let data: EconData | null = null;
function load(): EconData | null {
  if (data) return data;
  const s = store();
  if (!s) return null;
  try { data = { ...empty(), ...(JSON.parse(s.getItem(KEY) ?? 'null') ?? {}) }; } catch { data = empty(); }
  return data;
}
let saveQueued = false;
function save() {
  if (saveQueued) return;
  saveQueued = true;
  // batch the writes of one frame; storage is touched at most once per event burst
  queueMicrotask(() => { saveQueued = false; const s = store(); if (s && data) try { s.setItem(KEY, JSON.stringify(data)); } catch { /* storage full: drop */ } });
}
/** The data to record into, or null when logging is off or paused. */
function rec(): EconData | null { const d = load(); return d && !d.paused ? d : null; }

/** Everything recorded so far (read-only use: dev panel and export). */
export function econData(): EconData { return load() ?? empty(); }

// ------------------------------------------------------------------ sessions
let session: SessionRec | null = null;
let lastInput = 0;

/** Minutes played so far, menus included: all sessions plus the one going on now. */
export function minutesPlayed(now = Date.now()): number {
  const d = load();
  if (!d) return 0;
  let ms = 0;
  for (const s of d.sessions) ms += s.end - s.start;
  if (session && !d.sessions.includes(session)) ms += Math.max(0, now - session.start);
  return ms / 60000;
}
export const currentSession = (): SessionRec | null => session;

function touch(now = Date.now()) {
  const d = rec();
  if (!d) return;
  if (!session || now - lastInput > IDLE_MS) {
    // idle for 5 minutes: that session ended at the last input; this input starts a new one
    session = { start: now, end: now };
    d.sessions.push(session);
  }
  lastInput = now;
  session.end = now;
}

/** Start tracking play time. Call once when the game opens. */
export function econInit(): void {
  if (!store()) return;
  load();
  touch();
  const onInput = () => touch();
  for (const t of ['pointerdown', 'keydown', 'wheel', 'touchstart'] as const) window.addEventListener(t, onInput, { passive: true, capture: true });
  let lastMove = 0;
  window.addEventListener('mousemove', () => { const n = Date.now(); if (n - lastMove > 2000) { lastMove = n; touch(n); } }, { passive: true, capture: true });
  // write the open session now and then, so closing the tab keeps it
  setInterval(() => { if (session && Date.now() - lastInput <= IDLE_MS) save(); }, 15000);
  window.addEventListener('pagehide', () => save());
}

export function econPaused(): boolean { return !!load()?.paused; }
export function setEconPaused(paused: boolean): void {
  const d = load();
  if (!d) return;
  d.paused = paused;
  session = null; // resuming starts a fresh session
  if (!paused) touch();
  save();
}
export function resetEcon(): void {
  const d = load();
  if (!d) return;
  const paused = d.paused;
  data = { ...empty(), paused };
  session = null;
  if (!paused) touch();
  save();
}

// ------------------------------------------------------------------ events
let matchStartAt = 0;
/** A fight began (practice levels aren't logged). */
export function matchStart(now = Date.now()): void { if (rec()) matchStartAt = now; }

export interface MatchEndInfo extends Omit<MatchRec, 'start' | 'end'> {
  /** materials kept, split by where they came from */
  materialSources: { material: string; name: string; type: 'common' | 'rare'; count: number; source: string }[];
  boss?: Omit<BossRec, 't' | 'win' | 'turns' | 'damageDealt' | 'damageTaken'>;
}
export function matchEnd(m: MatchEndInfo, now = Date.now()): void {
  const d = rec();
  if (!d || !matchStartAt) return;
  const { materialSources, boss, ...rest } = m;
  d.matches.push({ ...rest, start: matchStartAt, end: now });
  for (const s of materialSources) d.materials.push({ t: now, ...s });
  if (boss) d.bosses.push({ ...boss, t: now, win: m.win, turns: m.turns, damageDealt: m.damageDealt, damageTaken: m.damageTaken });
  matchStartAt = 0;
  save();
}

export function purchase(p: Omit<PurchaseRec, 't' | 'minutesPlayed'>, now = Date.now()): void {
  const d = rec(); if (!d) return;
  d.purchases.push({ ...p, t: now, minutesPlayed: round2(minutesPlayed(now)) }); save();
}
export function income(i: Omit<IncomeRec, 't'>, now = Date.now()): void {
  const d = rec(); if (!d || (!i.coins && !i.xp && !i.rubies)) return;
  d.income.push({ ...i, t: now }); save();
}
export function materialFound(m: Omit<MaterialRec, 't'>, now = Date.now()): void {
  const d = rec(); if (!d) return;
  d.materials.push({ ...m, t: now }); save();
}
export function upgrade(u: Omit<UpgradeRec, 't'>, now = Date.now()): void {
  const d = rec(); if (!d) return;
  d.upgrades.push({ ...u, t: now }); save();
}
export function chestOpened(c: Omit<ChestRec, 't'>, now = Date.now()): void {
  const d = rec(); if (!d) return;
  d.chests.push({ ...c, t: now }); save();
}
export function itemEvent(i: Omit<ItemRec, 't'>, now = Date.now()): void {
  const d = rec(); if (!d) return;
  d.items.push({ ...i, t: now }); save();
}
export function levelUp(level: number, now = Date.now()): void {
  const d = rec(); if (!d) return;
  d.levels.push({ t: now, level, minutesPlayed: round2(minutesPlayed(now)) }); save();
}

export const round2 = (n: number) => Math.round(n * 100) / 100;
