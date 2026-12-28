/** App entry: owns the profile, switches between hub and battle, runs the fixed-step loop. */
import { preloadSvgCritters } from './render/svgCritters';
import { econInit, itemEvent } from './stats/econ';
import { serverNow, startServerClock } from './core/serverClock';
import { getItem } from './data/items';
import { grantTimed } from './rpg/shop';
import { owns } from './rpg/progression';
import { installEconPanel } from './ui/econPanel';
import { preloadHeldWeapons } from './render/heldWeapons';
import './styles.css';
import './workbench.css';
import './inventory.css';
import './achievements.css';
import './homeNav.css';
import './wardrobe.css';
import './races.css';
import './shop.css';
import './arena.css';
import './chestCave.css';
import './results.css';
import './turnPhone.css';
import { CHESTS } from './data/chestSettings';
import { expired, loadProfile, purgeExpired, saveProfile } from './rpg/profile';
import { freshTokens, spendBattleToken } from './rpg/tokens';
import { showLevelUp } from './ui/levelUp';
import type { Profile } from './data/types';
import { BACKFLIP_TEST, BARREL_TEST, METEOR_TEST, ROPE_PRACTICE, SPECIAL_TEST, type BattleSetup } from './game/battle';
import { startLoop } from './core/loop';
import { BattleView, type CoopLink } from './ui/battleView';
import { renderHub } from './ui/hub';
import { showMapTest } from './ui/mapTest';
import { clear, toast } from './ui/dom';
import { synth } from './audio/synth';
import { heldUpright, mountTurnPhone } from './ui/turnPhone';
import type { AppCtx } from './ui/context';

const canvas = document.getElementById('game') as HTMLCanvasElement;
const ui = document.getElementById('ui') as HTMLElement;
const g = canvas.getContext('2d')!;

let profile: Profile = loadProfile();
synth.enabled = profile.settings.sound;
let battle: BattleView | null = null;
let battleIsCoop = false;
let hubDirty = true;
preloadSvgCritters();
// hidden economy logger and its dev panel (Ctrl+Shift+E); turned off with ECON_ENABLED in stats/econ.ts
econInit();
installEconPanel((id) => { profile.keys[id]++; saveProfile(profile); toast(`+1 ${CHESTS.chests[id].name} key`, 'ok'); window.dispatchEvent(new Event('chest-keys')); }, (id, what) => {
  const name = getItem(id)!.name, had = owns(profile, id);
  if (what === 'give' || !had) { grantTimed(profile, id, CHESTS.exclusiveHours, serverNow(), true); itemEvent({ item: name, event: 'received', source: 'dev panel' }); }
  if (what === 'minute') profile.inventory[id].expiresAt = serverNow() + 60_000;
  saveProfile(profile);
  toast(what === 'minute' ? `${name}: 1 minute left` : `${name}: +${CHESTS.exclusiveHours} h`, 'ok');
  itemsChanged();
});
preloadHeldWeapons();

function resize() {
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
  hubDirty = true;
}
window.addEventListener('resize', resize);
resize();

const ctx: AppCtx = {
  get profile() { return profile; },
  save: () => saveProfile(profile),
  refresh: () => { if (!battle) showHub(); },
  startBattle,
  replaceProfile: (p) => { profile = p; synth.enabled = p.settings.sound; saveProfile(p); showHub(); },
};

// `npm run build:maps-test` (or ?maps in the address): pick one of the "giant object" maps and play it
const MAP_TEST = import.meta.env.MODE === 'maps-test' || new URLSearchParams(location.search).has('maps');

/** Open screens redraw what the player wears and owns. */
function itemsChanged(): void { window.dispatchEvent(new Event('items-changed')); }

/** the server has told the time, or did not answer: only now is anything taken away */
let clockReady = false;
/** Takes away what has run out (never during a fight: it lasts until the end of it). */
function dropExpired(): void {
  if (!clockReady) return;
  const gone = expired(profile).map((id) => getItem(id)).filter((it) => !!it);
  if (!purgeExpired(profile)) return;
  saveProfile(profile);
  for (const it of gone) if (it.chestOnly) itemEvent({ item: it.name, event: 'expired' });
  toast(gone.length === 1 ? `Time is up: ${gone[0].name} is gone.` : `Time is up for ${gone.map((it) => it.name).join(', ')}.`, 'info');
  itemsChanged();
}
void startServerClock().then(() => { clockReady = true; if (!battle) dropExpired(); });
setInterval(() => { if (!battle) dropExpired(); }, 1000);

function showHub() {
  if (MAP_TEST) { ui.className = 'hub'; showMapTest(ui, (mapId) => { profile.tokens = freshTokens(Date.now()); startBattle({ mode: 'arena', difficulty: 'easy', seed: (Math.random() * 1e9) | 0, bots: 1, mapId }); }); return; }
  dropExpired();
  clear(ui);
  hubDirty = true;
  ui.className = 'hub';
  const ready = renderHub(ui, ctx);
  if (profile.pendingLevelUp) showLevelUp(ctx, ready); else ready();
}

function startBattle(setup: BattleSetup, net?: CoopLink) {
  // every fight costs a battle token; co-op bosses also need today's co-op token
  const blocked = setup.practice ? null : spendBattleToken(profile, setup.coop ? 'coop' : setup.mode);
  if (blocked) { toast(blocked, 'bad'); net?.session.close(); if (battle) { battle.dispose(); battle = null; } showHub(); return; }
  clear(ui);
  ui.className = 'battle';
  battle?.dispose();
  saveProfile(profile);
  const view: BattleView = new BattleView(canvas, ui, profile, setup, (payout, rematch) => {
    if (battle !== view) return; // stale callback from an older battle
    saveProfile(profile);
    battle?.dispose();
    battle = null;
    if (rematch) startBattle({ ...setup, seed: (Math.random() * 1e9) | 0 });
    else showHub();
  }, net);
  battle = view;
  battleIsCoop = !!net;
}

// first user gesture unlocks audio
window.addEventListener('pointerdown', () => synth.unlock(), { once: false });
window.addEventListener('keydown', () => synth.unlock(), { once: false });

showHub();
// `npm run build:rope-test`: a page that opens straight in the rope practice level
if (import.meta.env.MODE === 'rope-test' || new URLSearchParams(location.search).has('rope')) startBattle(ROPE_PRACTICE);
// `npm run build:barrel-test`: the same for the barrel test level
if (import.meta.env.MODE === 'barrel-test' || new URLSearchParams(location.search).has('barrels')) startBattle(BARREL_TEST);
// `npm run build:backflip-test`: the same for the backflip test level
if (import.meta.env.MODE === 'backflip-test' || new URLSearchParams(location.search).has('backflip')) startBattle(BACKFLIP_TEST);
// `npm run build:meteor-test`: the same for the meteor test level
if (import.meta.env.MODE === 'meteor-test' || new URLSearchParams(location.search).has('meteor')) startBattle(METEOR_TEST);
// `npm run build:special-test`: the same for the chest weapon test level
if (import.meta.env.MODE === 'special-test' || new URLSearchParams(location.search).has('specials')) startBattle(SPECIAL_TEST);
mountTurnPhone();
// the "turn your phone" notice covers the game, so the battle waits behind it (co-op keeps running: your friend is still playing)
const waiting = () => heldUpright() && !battleIsCoop;
// ?speed=N runs N simulation steps per tick (testing aid; physics stay identical)
const speed = Math.max(1, Math.min(8, Number(new URLSearchParams(location.search).get('speed')) || 1));
startLoop(
  (dt) => { if (waiting()) return; for (let i = 0; i < speed; i++) battle?.update(dt); },
  (frameDt) => {
    // the screen's pixel scale can change without a resize event (Windows display scaling, moving to another monitor)
    const dpr = window.devicePixelRatio || 1;
    if (canvas.width !== Math.floor(window.innerWidth * dpr) || canvas.height !== Math.floor(window.innerHeight * dpr)) resize();
    if (battle && waiting()) return;
    if (battle) {
      battle.frame(frameDt);
      battle.render(g, frameDt);
    } else if (hubDirty) {
      // the menu is an SVG over the canvas: clear what the last battle left once, then stay idle
      hubDirty = false;
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.fillStyle = '#141a33'; g.fillRect(0, 0, canvas.width, canvas.height);
    }
  },
);

// handy for debugging from the console
(window as unknown as { boomburrow: unknown }).boomburrow = { get profile() { return profile; }, get battle() { return battle?.battle; }, ctx };
