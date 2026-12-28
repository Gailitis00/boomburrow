# Boomburrow: turn-based artillery

A 2D singleplayer, turn-based artillery RPG for the browser, inspired by the genre of Wormix-style games (but with its own critters, names, art and UI). The main menu is a snowy 3D-style village: the **Shop** (left), the **Arena** fortress (centre, with Bots and Bosses tabs) and your **Home** (right, with picture buttons at the top right for Weapons, Races, Wardrobe, Achievements and the Workshop). From level 4 a fourth island, the **Chest Island** (in front, in the middle), leads to the Chest Cave. The top bar shows only your level, coins, gems and a settings gear.

* HTML5 Canvas + TypeScript + Vite. No physics engine and almost no audio assets: critters, icons and the fight's sounds are generated in code. The victory and defeat screens play the files in `src/assets/sounds/results/`: replace one with a file of the same name (.mp3, .wav or .ogg) to change it. The hand-made maps are image files made by `tools/maps/`. The Plague Visage mask is made by `tools/masks/plague_visage.py`.
* Fixed timestep (`1/120 s`, frame time clamped), so the physics are identical at 60, 120 and 144 Hz.
* The AI aims with the **same** `stepBody` function, constants and timestep as real projectiles.

## Run it

```bash
npm install
npm run dev          # http://localhost:5173
npm test             # unit + simulation tests (vitest)
npm run build        # production build in dist/
npm run build:anim-test # the character animation test page, dist-anim/anim-test.html
npm run build:special-test # the test level for the chest-only weapons, dist/index.html
npm run build:results-test # the victory and defeat screens with buttons to replay them, dist-results/results-test.html
npm run build:single # one self-contained dist/index.html you can double-click or share
```

Requires Node 18+. Testing aid: `?speed=4` in the URL runs 4 simulation steps per tick. The physics are the same, only faster.

## Controls

| Input | Action |
|---|---|
| A / D or ← → | Walk. No limit: walk as far as you like until the turn timer ends |
| W / S or ↑ ↓ | Aim angle |
| Hold Space, then release | Charge power, release to fire (rifles, shotguns and the wrench fire instantly). Only the grappling hook also fires with a click |
| Airstrike, Meteor Shower or Homing Missile selected | The mouse is the target marker: double-click a spot to call it there. A / D, the wheel or right-click changes the side it comes from, also just after the double-click. The screen edge moves the camera, Esc cancels. Red with an X = it can't get there. Touch: tap to place, tap the marker to confirm, the arrow button turns it |
| Grappling hook selected | Aim with the mouse or W / S, click or Space fires. While attached: A / D swing, W / S shorten or lengthen the rope, and click, Space or Jump lets go (keeps momentum, a fast release does a backflip). 6 hooks a turn, also in mid-air. Using it does **not** end your turn |
| Hanging, with dynamite or a grenade selected | Fire drops it. That is your attack for the turn, and you can keep swinging until the fuse ends |
| F / R | Jump / backflip (high and only a little back, to get onto a ledge behind you; hold A / D to adjust the landing). All keys are editable in Settings (gear icon) |
| W / ↑ while the Jetpack is active | Fly (A/D to steer). Wyrmlings: jump, then hold W to fly. Corvids: hold W in the air to glide |
| 1–8 | Quick-bar weapons |
| Q or Tab | Full Arsenal Grid |
| Mouse wheel, + / − | Zoom (the mouse controls the camera and aims the hook) |
| Right-drag | Pan the camera (C re-centres) |
| G or F3 | Debug overlay: AI predicted trajectory, AI target, hitboxes, wind, phase |
| T | Skip turn |
| W / S while drilling | Steer the Rock Drill up or down |
| Esc | Pause menu (resume, sound, forfeit) |

## Folder structure

```
src/
  main.ts                 app entry: profile, hub <-> battle switching, fixed-step loop
  core/loop.ts            fixed timestep accumulator (dt clamped, capped catch-up)
  core/input.ts           keyboard + mouse state (presses/releases per frame)
  math/vec.ts, rng.ts     pure helpers, seeded PRNG, value noise
  physics/constants.ts    ONE place for gravity, wind, drag, DT, walk speed, rope tuning...
  physics/ballistics.ts   pure stepBody, launchVelocity, sweepSegment (anti-tunnelling), simulateFlight
  game/targeting.ts       weapons that hit a chosen spot: allowed spots, width, missile route
  game/airRaid.ts         the airstrike's planes and bombs
  physics/projectile.ts   live projectiles: bounce, fuse, homing, swept hits
  physics/character.ts    walking, step-up, slope slide, falling (no fall damage), knockback, water/out KO
  physics/rope.ts         grappling hook: aiming, hook flight, pendulum, corner wrap/unwrap
  physics/barrel.ts       the rolling oil barrel; barrelSettings.ts has every number of it
  physics/ropeSettings.ts every number of the grappling hook
  terrain/mask.ts         authoritative destructible bitmap (Uint8Array), carve/add circles and custom shapes
  terrain/collision.ts    isSolid, findGroundY, getSurfaceNormal, lineOfSight, circleHitsTerrain
  terrain/generator.ts    free standing spots (minions, crates, teleports)
  maps/                   the hand-made maps, one folder each, and index.ts (list, starts, random pick)
  terrain/themes.ts       colour themes per map
  data/types.ts           all core data models
  data/items.ts           THE unified item catalog (weapons, masks, artifacts, materials)
  data/recipes.ts         Workbench upgrade tree
  data/bosses.ts          boss definitions (rising strength), map nodes, trophy masks
  data/rewardSettings.ts  REWARDS: every number that decides what a match pays
  game/battle.ts          battle state machine + combat resolution (damage pipeline, statuses, explosions)
  game/oilBarrels.ts      oil barrels, burning puddles and floating oil
  game/factory.ts         builds hero / bots / bosses / minions from profile and data
  ai/solver.ts            ballistic solver (grid search + refinement) and difficulty spread
  ai/controller.ts        decision scoring and animated plans (attack, heal, shield, move, boss abilities)
  rpg/progression.ts      XP curve, levels, race bonuses, stat points, final stat computation
  rpg/shop.ts             buy-once / equip / unequip / craft / respec rules, 24h trophy masks
  rpg/profile.ts          localStorage save, versioned migration guard
  rpg/rewards.ts          battle payout: base, performance and win streak bonuses, loss and forfeit rules, bosses once a day in full, crate materials, boss trophy mask, progress
  rpg/matchResult.ts      what the victory and defeat screens show: stars, coins and where they came from, XP, loot
  ui/results.ts           the victory and defeat screens (one skippable sequence, anim/timeline.ts)
  render/*                camera, parallax, terrain canvas (destination-out craters + rim tint), critters, icons, battle renderer + canvas HUD
  anim/*                  walk, jump, backflip, damage, low HP and idle; battleAnim.ts plays them in battles (view only)
  ui/*                    hub, shop, wardrobe, races, workbench, boss map, arena, settings, battle dock + arsenal grid + results
  audio/synth.ts          Web Audio synth effects
tests/                    physics, solver, RPG rules, full bot-vs-bot battles, every-weapon test
scripts/                  headless Chrome smoke test and boss autoplay (puppeteer-core)
```

## Core data models (from `src/data/types.ts`)

```ts
interface Item {               // one catalog for Shop, Arsenal, Loadout, Crafting, combat and AI
  id; name; category: 'weapon'|'mask'|'artifact'|'material';
  subCategory?: 'close_range'|'special'|'long_range';
  cost: { coins?, gems? }; requiredLevel; timedHours?;   // no rarity: better items simply cost more
  stats: { hp?, armor?, damage?, critChance?, mobility? };
  passiveEffect?: { id: PassiveId; value; text };   // poison_immune, heal_bonus, lifesteal, knockback_resist, jump_bonus, thorns...
  weapon?: WeaponSpec;          // kind, damage, radius, speed, windFactor, gravityFactor, knockback,
                                // count/spread, fuse, bounce, cluster, status, cloud, chain, piercing,
                                // uses (per battle, -1 = unlimited), endsTurn
}
interface Character { id; team; x; y; vx; vy; grounded; facing; hp; stats: CharacterStats;
  passives; statuses; aimAngle; power; ammo; quickBar; weaponId; look; ai?: { difficulty; bossId? }; artifact?; rope?: Rope; jetFuel }
class TerrainMask { width; height; data: Uint8Array; isSolid(); carveCircle(); addCircle(); applyShape() }
interface BossDef { id; name; title; baseHp; armor; damageMult; maskId; weapons; phases: number[]; abilities: BossAbility[]; minion; map }
interface BossNode { id; bossId; x; y; requires?; requiredLevel; reward }
interface Profile { version; level; xp; statPoints; allocated; race; races; achievements; stats; coins; gems; materials;
  inventory: Record<id, { itemId; expiresAt? /* 24h boss masks */ }>;
  loadout: { mask; artifact; quickBar: [up to 7] }; progress: Record<nodeId, wins>; settings; stats }
```

## How the main systems work

**Terrain.** `TerrainMask` is the only collision truth. `TerrainView` paints it once into an offscreen canvas as weathered masonry: per-theme block courses with bevel lighting, mortar, cracks, moss, a ragged grass mat, hanging vines, trees and rocks, over a parallax of ruined towers, arches and jungle canopy. Explosions carve both: the mask via `carveCircle`, the canvas via `destination-out`, then a `source-atop` rim stroke and scorch gradient tint the newly exposed edge. A darkened copy of the original terrain is drawn behind it so caves and deep craters read as rock. The Bunker Kit adds terrain with `applyShape`. Explosions also throw debris particles in the terrain's colour.

**Characters.** Feet-point physics: walk with step-up (≤7 px), refuse walls, walk off ledges, slide on slopes steeper than 58°, fall with gravity when the ground is blown away (falls never hurt), and get KO'd in water or out of bounds. Knockback scales with blast falloff, and Heavy Shield resists it.

**Projectiles.** Each step uses `stepBody`, then `sweepSegment` checks every ≤2 px along the path, so a 3,800 px/s sniper round can't tunnel through 1 px walls (there's a test for this). Grenades bounce off surface normals and their fuse keeps counting. Mortars can split into bomblets. Homing missiles lock on after 0.55 s and fly to the spot the player chose.

**Targeting.** Weapons that hit a chosen spot share `src/game/targeting.ts` (which spots are allowed, how wide the hit is, a way there for the missile), `src/ui/targeting.ts` (mouse and touch) and `src/render/targetMark.ts` (the marker). A new strike weapon only needs `targeted: true` in `src/data/items.ts`. `Battle.fire` uses the same check as the marker's colour, so a red marker never fires. An airstrike waits one second (`src/game/airRaid.ts`), then the planes cross from the chosen side and drop the bombs over the marked area, allowing for the wind.

**Hand-made maps.** Bot fights in the Arena are played on fixed maps. You can't choose: every battle picks a random one, and random starting points too, so you can begin across the map from an enemy or close by (never under 150 px). A team of two or more is always spread over both halves, so the teams are mixed together. Every boss always fights on the same fitting map (`map` in `src/data/bosses.ts`, such as Yeti Woods for Skarn the Frost Wyrm; several bosses share one). Each folder in `src/maps/` has:

* `map.json`: name, difficulty, theme, water level (`null` = deadly falls), 8 spawn points in matching left and right pairs, supply crate zones, barrels, mines and the wind range.
* `terrain.png` (destructible) and `solid.png` (indestructible, optional): what is ground. `scripts/vite-map-mask.ts` packs them into the build. The `.svg` files with the same names are what you see, cut to the mask, with the outline and the grass, snow or stone strip redrawn around every crater.
* `sky`, `far`, `near`, `back` and `decor.svg`: parallax layers, inside walls, and decoration.

**The maps** are Shipwreck Cove, Yeti Woods, Giant Drill Mine, Garden Shed and The Library: huge things are the ground, over a plain sky. They are drawn with `tools/maps/big.py`, have no `far` and `near` layers and no `solid.png` (everything can be destroyed), and use two more fields in `map.json`: `ink` (outline colour) and `decor.front` (small things are drawn in front of the characters). Masts and trunks are in `back`, so they never block the way; explosions tear holes in that layer too. `?maps` in the address or `npm run build:maps-test` lets you pick one and play it.

`preview: true` in `map.json` keeps a map out of the random pick, so it is only on that test page. In Garden Shed the watering can and the rake are in `solid.png`, so nothing breaks them. `puddles` in `map.json` is shallow water (`src/game/puddles.ts`): whoever stands in it gets the Wet status for two turns, which puts out fire and keeps new fire from catching. A crater under a puddle lets the water out.

**The Library** has `inkFloor`, slippery ground (`src/game/slippery.ts`): you speed up slowly and glide on after you stop. Its `lampLight` is only a picture, and goes out when the shade is gone (`src/render/lampLight.ts`).

`tools/maps/<name>.py` draws a map; `python3 tools/maps/build.py [id]` writes its files and `node scripts/map-shots.mjs <folder> [id]` takes a picture of the whole map (needs `npm run dev`). `tests/maps.test.ts` checks with the real physics that the starts are fair, that the land is thick, that the two sides differ, that every spot can be reached and that there is no pit you can't leave. Barrels do 45 damage and set each other off, mines do 35 when you step close.

**Grappling hook.** Free and in every loadout. All its numbers are in one object, `ROPE_DEFAULTS` in `src/physics/ropeSettings.ts` (rope length, swing force, hooks per turn, bounce, no-fall-damage time, attacking while hanging). The hook flies straight up to 30% of the map width and sticks to any terrain; the dotted line shows where it lands (red = out of range) and near misses snap to the closest edge. Attached, you are a real pendulum: a free swing keeps its height, and pulling the rope in speeds it up. The rope bends around corners and straightens when you swing back, walls bounce you off with 35% of the speed, and the hook comes loose if its ground is destroyed. The look is in `src/render/ropeView.ts`. Falls never hurt in this game; if fall damage is ever added, use the fall distance from `stepCharacter`'s `landed` event, which leaves out the first second after a release.

**Rope practice.** Settings > Rope practice opens a fixed level (`src/terrain/ropeLevel.ts`) with pillars, a ceiling, gaps, a tunnel and a high ledge, five flags to reach and sliders for the rope's numbers. It costs no token, gives no rewards, and slider changes last until you leave. `?rope` in the URL opens it directly, and `npm run build:rope-test` builds it as one file.

**Oil barrels.** The Oil Barrel (Shop > Special) is a free action: pick it and press Space, and the character puts it down right where they carry it, in front of their feet. The ring on the ground is white where it may stand and red where not. It then stays a rolling body on the map (`src/physics/barrel.ts`): slopes, craters, explosions near it and melee hits move it. Fire (Molotov, burning ground, a burning character) makes it flash for half a second first; bullets and explosions set it off at once, so barrels chain. The burning oil it leaves gives Oiled and Burning (10 damage a turn, 2 turns; other fire hurts an Oiled character 50% more). A barrel that sinks lets its oil float up, and fire lights that too. Every number is in one object, `BARREL_DEFAULTS` in `src/physics/barrelSettings.ts`; the rules are in `src/game/oilBarrels.ts`. Bots shoot barrels that stand near you and step away from the ones beside them. These are not the fixed red barrels that belong to a map.

**Meteor Shower.** Five burning rocks fall one after another on a 240 px wide area. All its numbers are in one object, `METEOR_DEFAULTS` in `src/physics/meteorSettings.ts` (count, spread, damage, crater, delay, warning, wind, embers, shake, slow motion); uses, level and price are with the other weapons in `src/data/items.ts`. The rules are in `src/game/meteorShower.ts`: `meteorSpot` refuses a spot with a roof over its middle or over more than half of it, each meteor gets its own part of the area, and embers go out when the next turn starts (`emberTurns` keeps them longer). Its price (49,800 coins) follows the economy calculator: 480 minutes of play, the lower Epic target, at 6,225 coins an hour. Test level: Settings > Meteor test, `?meteor` in the address, or `npm run build:meteor-test` for a single file (`dist-meteor/index.html`).

**Chest weapons.** The Magnet Bomb, the Swap Ray and the Titan Grenade can't be bought: they only come from chests (`CHEST_ONLY` in `src/data/chestSettings.ts`), stack as `xN` and one is used up per shot, with one of them per turn at most. All their numbers are in `src/data/specialSettings.ts` (pull radius, time and strength, damage, craters, fuse); the rules are in `src/game/specials.ts` and the pull lines, beam and rings in `src/render/specials.ts`. After a Swap Ray the turn goes on; after a Titan Grenade the thrower can't move and the turn ends with the explosion. Every use is in the stats logger like any other weapon. Test level: Settings > Chest weapon test, `?specials` in the address, or `npm run build:special-test` for one file (`dist/index.html`). It has three dummies near a cliff, barrels, a mine, a crate across the gap and sliders; the stacks refill every turn.

**Backflip.** Its numbers are in `JUMP_DEFAULTS` in `src/physics/jumpSettings.ts` (`backflipUpSpeed`, `backflipBackSpeed`, `backflipAirControl`, `backflipTurns`). A wall behind only holds the character until it is above the edge, then the drift carries it onto the ledge. It turns twice, timed to end right before the landing, and only once when the flight is too short for two (a low ceiling, a ledge of twice the height). How fast jumps and backflips play (crouch, flight, landing) is in `JUMP_PACE` in the same file; the path stays the same. `PHYS.SHOT_PACE` does that for what guns and launchers fire. Settings > Backflip test (or `?backflip` in the URL, or `npm run build:backflip-test` for one file) opens a level with ledges of 1, 1.5 and 2 character heights and a low ceiling, with sliders for the four numbers.

**Barrel test.** Settings > Barrel test (or `?barrels` in the URL, or `npm run build:barrel-test` for one file) opens a level with a hill, three barrels in a row, floating oil and three dummies that come back when knocked out. It has sliders for the barrel's numbers and a switch that makes the dummies fight back.

**Supply crates.** At the start of a turn there is a small chance (14%, max 2 on the map) that a crate parachutes in. Walk into it to collect crafting materials (scrap, toxin, crystal, rarely a power core). Enemies smash crates they touch, and explosions destroy them. This is the only way to get materials.

**AI.** `solveShot` runs a grid search over angle and power with `simulateFlight` (same physics as real shots), including terrain collision and body hit tests. Blocked arcs end early and score badly, and friendly fire or self-splash is penalised. The best result is then refined locally. A difficulty spread (Gaussian angle and power error) is applied on top: Easy 6°, Medium 2.8°, Hard 1°, Boss 0.6°. The controller scores every option: each weapon against each enemy (expected damage × hit quality × accuracy, plus bonuses for finishing a kill or applying a status), heal or shield when low, repositioning when no clean shot exists or HP is low (with a ledge-safety check), and boss abilities with cooldowns and phase gates. Abilities are summons, armor-lock (−50% damage), heal, teleport, poison rain, and a telegraphed barrage: a red danger zone is marked, then missiles land on the boss's next turn. Turn on the debug overlay (G) to see the AI's predicted path and target.

**RPG.** Items are kept forever. There is no selling, no rarity and no ammo to restock. A limited weapon can be bought up to 4 times: each purchase adds one use per battle. The Bazooka, Wrench and Grappling Hook are unlimited. Your character wears 1 mask and holds 1 artifact (drawn in the off-hand). Every Shop price can be paid in coins or in gems (100 coins = 1 gem, rounded up). Upgrading a weapon costs coins or gems at the same rate and needs the previous weapon; the upgrade replaces it and keeps its uses per battle. Masks and artifacts merge two you own into one with both their stats, 15% stronger (3,500 to 7,000 coins). The Hunting Rifle is unlimited and fires twice a turn. Mobility is fixed (no stat points). Toxic clouds deal 50 a round to anyone who starts a turn inside (once, however many overlap), and the next turn waits until damage such as burning has finished. Hovering any weapon shows its damage. Settings has an Admin menu for setting coins, gems, level, arena tokens and owned items. The Arena uses tokens: every fight costs 1 battle token (10 a day, 1 back every 15 minutes, max 10). Solo bosses can be beaten as often as you like. Each level gives 3 stat points, +10 max HP, coins and gems, shown on a level-up screen in the main menu; a level 1 Burrower has 170 HP. At the Workbench, masks and artifacts show the item you want and the two items it is made from. Every mask gives some health, damage and armor. Level and funds checks apply everywhere. Equipped gear goes through `computeStats`, then `createHero`, so stat deltas and passives apply in the very next battle. Saves are versioned (`SAVE_VERSION = 6`), with migrations from v1 to v5 and sanitising of unknown or expired items.

**Match rewards.** Every number is in `REWARDS` in `src/data/rewardSettings.ts`. A bot match pays a fixed amount for its difficulty, whatever the number of bots. A win adds up to 20% for performance (damage and knockouts for each of your own turns) and 5% for each bot win in a row before it, up to 25%; both count from the win coins. Bosses pay a table of their own, a boss loss pays 30% of the coins and XP, and co-op multiplies the boss table. Losses and forfeits pay nothing before 3 turns or 60 seconds, less for fewer than 3 own turns or no damage, at most half for a forfeit, and nothing after 5 quick losses in a row until a win or a full match. The victory and defeat screens show the parts, and the stats logger records them (`coinsBase`, `coinsPerformance`, `coinsStreakBonus`, `rewardReason`).

**Bosses.** One fixed difficulty per boss, and each boss is stronger than the one before (HP 380 → 520 → 700 → 900, damage ×0.85 → ×1.0 → ×1.2 → ×1.4). Beating a boss gives you its mask for 24 hours; beating it again refreshes the timer.

**Forge.** Workbench > Forge raises masks and artifacts you own for good (not 24h trophies) from +1 to +10. Each tier adds 8% to the item's own stats. Up to +4 it always works; from +5 the chance drops from 90% to 30% at +10. A failure costs the coins and materials but never the item or its tier, and every failure in a row adds 10% to the next try. Bonus slots open at +3, +6 and +9 with a random bonus (max HP, armor, damage, crit, lifesteal, healing, poison or fire protection) that can be rerolled for 600 coins and 2 gems (`src/rpg/forge.ts`).

**Boss mechanics.** Old Moss raises a one-hit ward totem somewhere on the map every 2nd boss turn (a carved totem with no health bar); while it stands Old Moss takes only 35% of any damage (poison too), and it leaps out of the water once per battle. GR-1ND starts with 300 armor (plus its mask) and loses 5% of its starting plating with every hit; poison and fire never hurt it but each tick strips 5% plating. Nyx uses a Sniper Rifle and calls up to two Airstrikes a battle, dodges 5% of hits completely, and teleports away if a hero is close when its turn ends. Some later bosses flood the map (the water rises up to 120 px) or raise a gale (storm wind next round); co-op bosses unlock each ability one phase earlier. The first win of the day against a boss pays in full, more wins against it that day pay 25% (the mask is the same).

**Chest items.** Four masks and artifacts come only from chests and stay 12 hours of real time; another one adds 12: the Wooden Staff (Rare: heals 8 HP a turn, attacks 5% weaker), the Lantern (Epic: half the wind, mines and traps outlined in blue, +10% crit), the Phoenix Mask (Boss: Rebirth at 30% HP once a match, 25 damage around you) and the Burning Skeleton Mask (Co-op: explosions burn enemies for 8 on their next 2 turns, and you can't burn). The numbers are in `src/data/chestItemSettings.ts`, the rules in `src/game/chestAbilities.ts`, the effects in `src/render/abilityFx.ts`. `chestAbilities: false` in the `BattleSetup` switches the abilities off for a ranked or tournament fight. When the time is up the slot goes back to what was worn before; a fight that has started is finished with the item. The pictures are stand-ins drawn by `python3 tools/masks/chest_items.py`.

**The clock.** Everything that runs out (chest items, boss trophies) uses `src/core/serverClock.ts`: the time comes from the `Date` header of the web server the game is loaded from, not from the device. Without a server it falls back to the device clock but never goes back in time. The expiry itself is stored in the save, in the browser: there is no game server, so someone who edits their save can still change it. The stats panel (Ctrl+Shift+E) can give each item and set its timer to 1 minute; received, equipped, ability and expired events are in its tables and in `chest_items.csv`.

**Chests and keys.** Five chests (Common, Rare, Epic, Boss, Co-op) are opened in the Chest Cave with keys that are only won by playing: 7% of won bot fights, bosses 6 to 15 (the first win of the day against each) and co-op bosses, all from level 4. A chest gives 1 or 2 different lines of its own list: coins, rubies, a single-use weapon, an exclusive mask or artifact for 12 hours (another one adds 12 hours) or, in the Epic chest, a jackpot. Every number and list is in `src/data/chestSettings.ts`; the rules are in `src/rpg/chests.ts`. The rewards are given and saved the moment the key is used, before the animation. Single-use weapons are in the Arsenal with a yellow `+n`; in battle they add to the uses you own and are taken off once fired. The Chest Island (`src/ui/chestIsland.ts`) plays its unlocking once, after the level-up screen (`chestIslandSeen` in the save). The chests are real 3D boxes projected to SVG (`src/render/chest3d.ts`), so the lid can stand at any angle. `python3 tools/chests/island.py` and `cave.py` draw the island and the cave. For testing, the stats panel (Ctrl+Shift+E) has a button for each key, and so does the Admin menu; every opening is in the panel's chest table and `chests.csv`.

**Online co-op.** Arena > Co-op. The host presses Create room and gets a 5-letter code; the friend types it and presses Join. PeerJS (`src/net/coop.ts`) uses the free public broker (0.peerjs.com) only to introduce the two browsers, then everything goes peer-to-peer over WebRTC; there is no game server. The host's browser runs the whole fight. About 30 times a second it sends a snapshot (`src/net/snapshot.ts`) with the characters, projectiles, clouds, crates, timer and turn, plus the particle bursts, terrain carves and sounds since the last one. The friend builds the same map from the seed, replays the terrain edits and effects, and draws the snapshots. On the friend's turn their keys (held actions plus press and release edges) and UI commands (weapon pick, skip, airstrike spot) go to the host, where `RemoteInput` feeds the same control code as the keyboard. Turn order is host, friend, then one enemy (`Battle.nextCharacter` with `setup.coop`). Co-op bosses have 1.8× HP, +6 armor and +15% damage. A win pays 2.5× coins and XP, double gems, guaranteed rare materials, the boss's trophy mask for 48h, and an exclusive mask on the first clear of every third co-op boss (Twinlink Goggles, Bondforged Faceplate, Pact Hood, Kindred Plumes, Allied Crown). Each player settles rewards on their own save. Every fight costs 1 battle token, and there is one co-op boss win a day. If the friend leaves, the host carries on and the friend's turns are skipped. If the host leaves, the friend returns to the hub. `?peerhost=host:port` points at a self-hosted PeerJS server for testing.

**How co-op stays smooth.** Both browsers run the whole fight from the same seed, tick by tick. Only the player whose turn it is sends anything: their controls, tagged with the tick number (see `src/net/lockstep.ts`). The other browser plays the same ticks with a small buffer, so it looks as smooth as a solo game. Bot and boss turns need no network at all. Every half second the host sends a fingerprint of the fight; if the friend's game ever differs, it loads the host's full state and replays its own controls.

**Playing co-op from different networks.** Both players open the same hosted copy of the game (for example the GitHub Pages site below); it is a static site, so nothing else needs to run. Browsers first try a direct WebRTC connection (public STUN servers, then the PeerJS and Open Relay TURN relays). If that has not connected after about 9 seconds, the friend falls back to a backup relay: messages go through a free public MQTT broker (EMQX, then HiveMQ) over a secure WebSocket, which works on any network that can open normal websites. The host listens on both at once, and the backup relay is also used if the PeerJS broker itself is unreachable. To add your own TURN server, add the repository secrets `TURN_URLS` (comma separated), `TURN_USERNAME` and `TURN_CREDENTIAL` and re-run the Pages workflow. Locally the same values work as `VITE_TURN_URLS`, `VITE_TURN_USERNAME` and `VITE_TURN_CREDENTIAL` in a `.env.local` file.

**GitHub Pages.** `.github/workflows/pages.yml` runs the tests, builds and publishes `dist/` on every push to `main`. Turn it on once in the repository's Settings > Pages > Source: GitHub Actions. Pages on a private repository needs a paid GitHub plan; on a free plan make the repository public first.

## Content

* **Weapons (32):** Close range: Trusty Wrench, War Hammer (35% of the target's health, 60 to 280, and buries them), Knockout Wrench* (much more knockback), Combat Shotgun, Sawed-Off, Dragon's Breath*. Special: Oil Barrel (place it, then shoot, burn or knock it), Dynamite (dropped at your feet, 3 s fuse, 75 damage), Rock Drill (tunnels for 5 s, steer with W/S, falls if there's no ground under it, unlimited), Frag Grenade, Poison Grenade, Cluster Mortar, Freeze Orb, Shock Orb, Jetpack, Medkit, Bubble Shield, Bunker Kit, Grappling Hook, Toxic Cluster*, Plague Mortar*, Frost Mortar*, Storm Orb*. Long range: Molotov Cocktail (burning ground, 8 HP/s for 5 s), Hunting Rifle (unlimited, 2 shots a turn), Sniper Rifle and Railgun* (ignore 10% armor), Bazooka, Plasma Launcher*, Homing Missile, Airstrike, Meteor Shower. (* = crafted at the Workbench)
* **Masks:** Gas Mask, Medic Cap, Tactician Visor, Horned Helm, Storm Crown. Boss trophies (24h): Fizzwick's Goggles, Spirit Feathers, GR-1ND Faceplate, Umbral Hood, Rime Kabuto (Skarn's samurai helmet) and more. The Homing Missile hits up to 60% harder the further it flies.
* **Artifacts:** Vampire Fang, Heavy Shield, Wind Feather, Thorn Idol, Shadow Eye.
* **Bosses (15, five per sea on a treasure map):** Dr. Fizzwick, Old Moss, GR-1ND, Nyx, Skarn the Frost Wyrm, Basalt the Living Mountain, Morrow the Storm Raven, Grublord the Bog King, Hollow Whisker the Night Stalker, Gorrak the Deep Driller, Pyraxis the Ember Tyrant, Malgrin the Hex Warlock, AUREX the Gilded Titan, Dr. Morbus the Plague Doctor and Vorr the Abyss Sovereign. Each one is tougher than the last, and from Nyx onwards they teleport back up instead of drowning. Bosses and their minions are the same races players use. Every boss wears its own trophy mask (with its stats) and drops it for 24 hours. Bosses start at level 2.
* **Rewards:** only for winning. Arena: Easy (1 or 2 bots, random), Medium (2) or Hard (2 or 3, random); more bots pay more.
* **Races** (unlock by level, then buy): Burrower (starter, sturdy), Felid (double-tap Jump for climbing mode: walk on walls and ceilings), Bogling (huge leaps, escapes water once per battle, 50% poison protection), Delver (tunnels by walking), Stoneborn (heavy armor, barely knocked back, can't be frozen), Corvid (glides, crit and aim), Wyrmling (flies, 50% fire protection). There are no classes.
* **Achievements:** 9 achievements, each completed three times (Bronze, Silver, Gold) with harder goals and bigger coin, gem and XP rewards.
* **Shop:** the inside of the village shop, a full screen of its own (`src/ui/shop.ts`, look in `src/shop.css`, art in `src/assets/shop/`). Weapons hang on a rack, masks sit on mannequin heads and artifacts on pedestals; each shelf shows 3 and longer lists scroll sideways. The sheet on the counter shows the details, the change against what you wear, and the buttons.
* **Weapon pictures:** all 33 weapons are drawn in code in `tools/weapons` (`node tools/weapons/build.mjs` writes `src/assets/weapons`): an icon, a version held in matches and, where needed, what it fires. `src/render/heldWeapons.ts` puts them in the hand, `src/render/weaponFx.ts` draws swings, shots and blasts. `npm run build:weapon-test` makes a page that shows them all.
* **Workbench:** each item appears in one upgrade path. Cluster Mortar → Toxic Cluster → Plague Mortar or Frost Mortar (pick one route). It is a full screen of its own (layers in src/assets/workbench/, look in src/workbench.css). Weapons upgrade from the previous weapon, replacing it. Every upgrade is paid in coins or in gems (100 coins = 1 gem, rounded up); crate materials are only used in the Forge. Masks (Plague Visage, Warlord Helm) and artifacts (Titan Core, Blood Idol) are made from two you own, plus a lot of coins and a minimum level, with no materials.
* **Materials (10, only from supply crates):** Scrap, Blast Powder, Copper Wire, Beast Hide, Lamp Oil, Toxin Vial, Frost Crystal, Ember Shard, Storm Glass, Power Core.
* **Save:** version 5 (older saves migrate automatically).
