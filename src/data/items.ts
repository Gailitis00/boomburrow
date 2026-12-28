/**
 * THE unified item catalog. Shop, Arsenal Grid, Loadout, Crafting, combat and AI
 * all read from here. Add an item once and it shows up everywhere it belongs.
 */
import type { Item, StatBlock, WeaponSpec } from './types';
import { RECIPES } from './recipes';
import { BARREL } from '../physics/barrelSettings';
import { METEOR_DEFAULTS } from '../physics/meteorSettings';
import { MAGNET, TITAN } from './specialSettings';
import { CHEST_ITEMS } from './chestItemSettings';

const { staff: STAFF, lantern: LANTERN, phoenix: PHOENIX, skull: SKULL } = CHEST_ITEMS;
const pc = (share: number): string => `${Math.round(share * 100)}%`;

const W = (spec: Partial<WeaponSpec> & Pick<WeaponSpec, 'kind'>): WeaponSpec => ({
  damage: 0, radius: 0, speed: 900, windFactor: 0, gravityFactor: 1, knockback: 200,
  uses: 1, endsTurn: true, ...spec,
});

export const ITEMS: Item[] = [
  // ---------------- Close range ----------------
  { id: 'wrench', name: 'Trusty Wrench', category: 'weapon', subCategory: 'close_range', cost: { coins: 0 }, requiredLevel: 1, stats: {}, icon: 'weapon', color: '#b8c4cc',
    description: 'A big swing that knocks foes flying. Never runs out.',
    weapon: W({ kind: 'melee', damage: 40, radius: 0, knockback: 520, uses: -1, fixedPower: true }) },
  { id: 'heavy_wrench', name: 'Knockout Wrench', category: 'weapon', subCategory: 'close_range', cost: { coins: 0 }, requiredLevel: 3, stats: {}, icon: 'weapon', color: '#e0b040', shopHidden: true,
    description: 'Crafted. A weighted steel wrench that sends foes flying much further. Never runs out.',
    weapon: W({ kind: 'melee', damage: 45, radius: 0, knockback: 860, uses: -1, fixedPower: true }) },
  { id: 'shotgun', name: 'Combat Shotgun', category: 'weapon', subCategory: 'close_range', cost: { coins: 140 }, requiredLevel: 1, stats: {}, icon: 'weapon', color: '#8b5a2b',
    description: 'Five pellets in a tight cone. Great at mid range.',
    weapon: W({ kind: 'pellets', damage: 15, radius: 9, speed: 1700, gravityFactor: 0.25, count: 5, spreadDeg: 9, knockback: 90, fixedPower: true, uses: 1 }) },
  { id: 'sawed_off', name: 'Sawed-Off', category: 'weapon', subCategory: 'close_range', cost: { coins: 260 }, requiredLevel: 3, stats: {}, icon: 'weapon', color: '#6b3d1f',
    description: 'Eight pellets, wide spread, brutal up close.',
    weapon: W({ kind: 'pellets', damage: 13, radius: 7, speed: 1500, gravityFactor: 0.3, count: 8, spreadDeg: 20, knockback: 110, fixedPower: true, uses: 2 }) },
  { id: 'dragon_shotgun', name: "Dragon's Breath", category: 'weapon', subCategory: 'close_range', cost: { coins: 0 }, requiredLevel: 5, stats: {}, icon: 'weapon', color: '#ff6a2a', shopHidden: true,
    description: 'Crafted. Incendiary pellets set targets burning for 2 turns.',
    weapon: W({ kind: 'pellets', damage: 15, radius: 10, speed: 1600, gravityFactor: 0.3, count: 7, spreadDeg: 16, knockback: 100, fixedPower: true, uses: 3, status: { id: 'burning', turns: 2, value: 12 } }) },

  { id: 'hammer', name: 'War Hammer', category: 'weapon', subCategory: 'close_range', cost: { coins: 900 }, requiredLevel: 3, stats: {}, icon: 'weapon', color: '#8a929c',
    description: 'One crushing blow: takes 35% of the target\u2019s health (at least 60, at most 280) and hammers them into the ground.',
    weapon: W({ kind: 'hammer', damage: 0, radius: 0, knockback: 0, uses: 4, fixedPower: true }) },

  // ---------------- Special ----------------
  { id: 'dynamite', name: 'Dynamite', category: 'weapon', subCategory: 'special', cost: { coins: 650 }, requiredLevel: 2, stats: {}, icon: 'weapon', color: '#c8302a',
    description: 'Drop it at your feet, then run: it goes off after 3 seconds for 75 damage.',
    weapon: W({ kind: 'dynamite', damage: 75, radius: 52, speed: 0, knockback: 380, fuseSec: 3, uses: 4, endsTurn: false, fixedPower: true }) },
  { id: 'oil_barrel', name: 'Oil Barrel', category: 'weapon', subCategory: 'special', cost: { coins: 700 }, requiredLevel: 2, stats: {}, icon: 'weapon', color: '#d2323c',
    description: 'Put it down in front of you, then still move and attack. Fire, bullets and explosions set it off, and it leaves burning oil for 2 turns. Hit it with a wrench or hammer to send it rolling. It hurts you too!',
    weapon: W({ kind: 'barrel', damage: BARREL.damage, radius: BARREL.radius, speed: 0, knockback: BARREL.knockback, uses: BARREL.perBattle, startUses: BARREL.perBattle, maxUses: BARREL.perBattle, endsTurn: false, fixedPower: true }) },
  { id: 'drill', name: 'Rock Drill', category: 'weapon', subCategory: 'special', cost: { coins: 1400 }, requiredLevel: 4, stats: {}, icon: 'weapon', color: '#d8a030',
    description: 'Bores a tunnel straight ahead for 5 seconds. Steer up and down with W/S. Unlimited, and it does not end your turn.',
    weapon: W({ kind: 'drill', uses: -1, endsTurn: false, fixedPower: true, amount: 5 }) },
  { id: 'grapple', name: 'Grappling Hook', category: 'weapon', subCategory: 'special',
    cost: { coins: 0 }, requiredLevel: 1, stats: {}, icon: 'weapon', color: '#9aa0a8',
    description: 'Ninja rope. Aim with the mouse, click or Space to shoot. A/D swings, W/S changes the rope length, Space lets go. 6 hooks a turn, also in mid-air. Never ends your turn.',
    weapon: W({ kind: 'grapple', speed: 2600, uses: -1, endsTurn: false, fixedPower: true }) },
  { id: 'grenade', name: 'Frag Grenade', category: 'weapon', subCategory: 'special', cost: { coins: 90 }, requiredLevel: 1, stats: {}, icon: 'weapon', color: '#4f7a3a',
    description: 'Low bounce, 3 second fuse, big blast. Wind does not affect it. Lob it into trenches.',
    weapon: W({ kind: 'grenade', damage: 60, radius: 58, speed: 760, windFactor: 0, fuseSec: 3, bounciness: 0.22, knockback: 300, uses: 1 }) },
  { id: 'poison_grenade', name: 'Poison Grenade', category: 'weapon', subCategory: 'special', cost: { coins: 160 }, requiredLevel: 2, stats: {}, icon: 'weapon', color: '#8fd13a',
    description: 'No blast: it bursts into a big toxic cloud for 6 rounds (50 damage a round to anyone inside) and poisons anyone in it.',
    weapon: W({ kind: 'grenade', damage: 0, radius: 0, speed: 760, windFactor: 0, fuseSec: 2.5, bounciness: 0.2, knockback: 0, uses: 2, gasOnly: true,
      status: { id: 'poison', turns: 3, value: 10 }, cloud: { radius: 125, turns: 6, damage: 50 } }) },
  { id: 'cluster_mortar', name: 'Cluster Mortar', category: 'weapon', subCategory: 'special', cost: { coins: 280 }, requiredLevel: 3, stats: {}, icon: 'weapon', color: '#c2532f',
    description: 'Bursts into five bomblets on impact.',
    weapon: W({ kind: 'mortar', damage: 38, radius: 30, speed: 820, windFactor: 0.7, knockback: 220, uses: 2, cluster: { count: 5, damage: 22, radius: 22 } }) },
  { id: 'freeze_orb', name: 'Freeze Orb', category: 'weapon', subCategory: 'special', cost: { coins: 240 }, requiredLevel: 2, stats: {}, icon: 'weapon', color: '#7fe3ff',
    description: 'Frozen targets skip their next turn.',
    weapon: W({ kind: 'mortar', damage: 22, radius: 44, speed: 780, windFactor: 0.6, knockback: 60, uses: 2, status: { id: 'frozen', turns: 1, value: 0 } }) },
  { id: 'shock_orb', name: 'Shock Orb', category: 'weapon', subCategory: 'special', cost: { coins: 300 }, requiredLevel: 4, stats: {}, icon: 'weapon', color: '#ffe24a',
    description: 'Lightning arcs to every enemy within 170px of the blast.',
    weapon: W({ kind: 'mortar', damage: 34, radius: 36, speed: 800, windFactor: 0.6, knockback: 140, uses: 2, chain: { range: 170, damage: 26 } }) },
  { id: 'jetpack', name: 'Jetpack', category: 'weapon', subCategory: 'special', cost: { coins: 120 }, requiredLevel: 1, stats: {}, icon: 'weapon', color: '#e0a030',
    description: 'Fly for 3 seconds (hold W/Up or Space). Does not end your turn.',
    weapon: W({ kind: 'jetpack', amount: 3, uses: 1, endsTurn: false }) },
  { id: 'medkit', name: 'Medkit', category: 'weapon', subCategory: 'special', cost: { coins: 110 }, requiredLevel: 1, stats: {}, icon: 'weapon', color: '#ff5d6c',
    description: 'Restore 50% of your missing health and cure poison/burning. Once per battle, and it does not end your turn.',
    weapon: W({ kind: 'heal', amount: 0.5, uses: 1, maxUses: 1, endsTurn: false }) },
  { id: 'bubble_shield', name: 'Bubble Shield', category: 'weapon', subCategory: 'special', cost: { coins: 220 }, requiredLevel: 3, stats: {}, icon: 'weapon', color: '#6fb8ff',
    description: 'Absorbs the next 90 damage (lasts 2 turns). Once per battle.',
    weapon: W({ kind: 'shield', amount: 90, uses: 1, maxUses: 1 }) },
  { id: 'bunker', name: 'Bunker Kit', category: 'weapon', subCategory: 'special', cost: { coins: 130 }, requiredLevel: 2, stats: {}, icon: 'weapon', color: '#a08a6a',
    description: 'Raise a rock dome around yourself. Does not end your turn.',
    weapon: W({ kind: 'bunker', radius: 46, uses: 1, endsTurn: false }) },
  { id: 'toxic_cluster', name: 'Toxic Cluster', category: 'weapon', subCategory: 'special', cost: { coins: 0 }, requiredLevel: 4, stats: {}, icon: 'weapon', color: '#9bff3a', shopHidden: true,
    description: 'Crafted. A mortar that splits into poison bomblets.',
    weapon: W({ kind: 'mortar', damage: 30, radius: 30, speed: 820, windFactor: 0.7, knockback: 160, uses: 3,
      cluster: { count: 4, damage: 18, radius: 22 }, status: { id: 'poison', turns: 3, value: 12 }, cloud: { radius: 60, turns: 2, damage: 50 } }) },
  { id: 'plague_mortar', name: 'Plague Mortar', category: 'weapon', subCategory: 'special', cost: { coins: 0 }, requiredLevel: 7, stats: {}, icon: 'weapon', color: '#5aff8a', shopHidden: true,
    description: 'Crafted from the Scientist core. Huge lingering plague cloud.',
    weapon: W({ kind: 'mortar', damage: 45, radius: 40, speed: 840, windFactor: 0.6, knockback: 200, uses: 4,
      cluster: { count: 6, damage: 20, radius: 24 }, status: { id: 'poison', turns: 4, value: 16 }, cloud: { radius: 110, turns: 4, damage: 50 } }) },
  { id: 'frost_mortar', name: 'Frost Mortar', category: 'weapon', subCategory: 'special', cost: { coins: 0 }, requiredLevel: 5, stats: {}, icon: 'weapon', color: '#bdf4ff', shopHidden: true,
    description: 'Crafted. Freezing bomblets rain over a wide area.',
    weapon: W({ kind: 'mortar', damage: 26, radius: 40, speed: 800, windFactor: 0.6, knockback: 80, uses: 3,
      cluster: { count: 4, damage: 16, radius: 26 }, status: { id: 'frozen', turns: 1, value: 0 } }) },
  { id: 'storm_orb', name: 'Storm Orb', category: 'weapon', subCategory: 'special', cost: { coins: 0 }, requiredLevel: 5, stats: {}, icon: 'weapon', color: '#fff36a', shopHidden: true,
    description: 'Crafted. Lightning jumps 300px and hits harder.',
    weapon: W({ kind: 'mortar', damage: 45, radius: 40, speed: 820, windFactor: 0.5, knockback: 160, uses: 3, chain: { range: 300, damage: 40 } }) },

  // only from chests: every copy is used up when fired, and they stack
  { id: 'magnet_bomb', name: 'Magnet Bomb', category: 'weapon', subCategory: 'special', cost: { coins: 0 }, shopHidden: true, special: true, requiredLevel: 1, stats: {}, icon: 'weapon', color: '#d2323c',
    description: 'Bounces once, sticks to the ground and pulls in everyone nearby, with crates, barrels and mines. Then it explodes. Wind pushes it. Single-use, only from chests.',
    weapon: W({ kind: 'magnet', damage: MAGNET.damage, radius: MAGNET.radius, speed: MAGNET.speed, windFactor: MAGNET.wind, fuseSec: MAGNET.pullTime, bounciness: MAGNET.bounce, knockback: MAGNET.knockback, falloff: 0.7, uses: 1, maxUses: 1 }) },
  { id: 'swap_ray', name: 'Swap Ray', category: 'weapon', subCategory: 'special', cost: { coins: 0 }, shopHidden: true, special: true, requiredLevel: 1, stats: {}, icon: 'weapon', color: '#7f3fc8',
    description: 'You trade places with the first character, crate or barrel it hits, and your turn goes on. Hitting the ground wastes it. Single-use, only from chests.',
    weapon: W({ kind: 'swap', speed: 0, gravityFactor: 0, knockback: 0, uses: 1, maxUses: 1, endsTurn: false, fixedPower: true }) },
  { id: 'titan_grenade', name: 'Titan Grenade', category: 'weapon', subCategory: 'special', cost: { coins: 0 }, shopHidden: true, special: true, requiredLevel: 1, stats: {}, icon: 'weapon', color: '#46436c',
    description: 'A heavy grenade with a 3 second fuse and a gigantic explosion. You can\u2019t move after throwing it, so throw it far enough. Single-use, only from chests.',
    weapon: W({ kind: 'grenade', damage: TITAN.damage, radius: TITAN.radius, speed: TITAN.speed, windFactor: 0, gravityFactor: TITAN.gravity, fuseSec: TITAN.fuse, bounciness: TITAN.bounce, knockback: TITAN.knockback, falloff: 0.85, rooted: true, uses: 1, maxUses: 1 }) },

  // ---------------- Long range ----------------
  { id: 'hunting_rifle', name: 'Hunting Rifle', category: 'weapon', subCategory: 'long_range', cost: { coins: 150 }, requiredLevel: 1, stats: {}, icon: 'weapon', color: '#9a6a3a',
    description: 'Fast straight shot. Ignores wind. Never runs out, and you fire twice each turn.',
    weapon: W({ kind: 'bullet', damage: 36, radius: 10, speed: 2400, gravityFactor: 0.12, knockback: 140, fixedPower: true, uses: -1, shots: 2 }) },
  { id: 'sniper', name: 'Sniper Rifle', category: 'weapon', subCategory: 'long_range', cost: { coins: 320 }, requiredLevel: 3, stats: { critChance: 0.1 }, icon: 'weapon', color: '#3a4a5a',
    description: 'Very fast, high damage, +10% crit. Hits harder from further away (up to +60%). Ignores 10% of the target\u2019s armor.',
    weapon: W({ kind: 'bullet', damage: 72, radius: 12, speed: 3800, gravityFactor: 0.05, knockback: 200, fixedPower: true, uses: 2, armorPierce: 0.1, rangeBonus: 0.6 }) },
  { id: 'railgun', name: 'Railgun', category: 'weapon', subCategory: 'long_range', cost: { coins: 0 }, requiredLevel: 7, stats: { critChance: 0.1 }, icon: 'weapon', color: '#5affff', shopHidden: true,
    description: 'Crafted. Pierces terrain, hits harder from further away (up to +60%) and ignores 15% of the target\u2019s armor.',
    weapon: W({ kind: 'bullet', damage: 85, radius: 14, speed: 4200, gravityFactor: 0, knockback: 260, fixedPower: true, uses: 3, piercing: true, armorPierce: 0.15, rangeBonus: 0.6 }) },
  { id: 'molotov', name: 'Molotov Cocktail', category: 'weapon', subCategory: 'long_range', cost: { coins: 750 }, requiredLevel: 3, stats: {}, icon: 'weapon', color: '#ff7a1a',
    description: 'Shatters on impact and sets the ground ablaze. Anyone in the flames burns for 8 HP a second for 5 seconds. Wind does not affect it.',
    weapon: W({ kind: 'molotov', damage: 32, radius: 26, speed: 780, windFactor: 0, knockback: 120, uses: 4, fire: { patches: 6, spread: 70, dps: 8, secs: 5 } }) },
  { id: 'bazooka', name: 'Bazooka', category: 'weapon', subCategory: 'long_range', cost: { coins: 0 }, requiredLevel: 1, stats: {}, icon: 'weapon', color: '#5a8a3a',
    description: 'Classic rocket. Wind pushes it around. Never runs out.',
    weapon: W({ kind: 'rocket', damage: 62, radius: 46, speed: 980, windFactor: 1, knockback: 340, uses: -1 }) },
  { id: 'plasma_bazooka', name: 'Plasma Launcher', category: 'weapon', subCategory: 'long_range', cost: { coins: 0 }, requiredLevel: 5, stats: {}, icon: 'weapon', color: '#d05aff', shopHidden: true,
    description: 'Crafted. Bigger blast, less wind drift.',
    weapon: W({ kind: 'rocket', damage: 90, radius: 62, speed: 1050, windFactor: 0.6, knockback: 420, uses: 3 }) },
  { id: 'homing_missile', name: 'Homing Missile', category: 'weapon', subCategory: 'long_range', cost: { coins: 520 }, requiredLevel: 4, stats: {}, icon: 'weapon', color: '#ff8a3a',
    description: 'Double-click a spot and it finds its own way there. The further it flies, the harder it hits (up to +60%).',
    weapon: W({ kind: 'homing', damage: 55, radius: 40, speed: 700, windFactor: 0.3, knockback: 300, uses: 3, rangeBonus: 0.6, rangeByPath: true }) },
  { id: 'airstrike', name: 'Airstrike', category: 'weapon', subCategory: 'long_range', cost: { coins: 650 }, requiredLevel: 5, stats: {}, icon: 'weapon', color: '#7a8aa0',
    description: 'Double-click a spot: planes fly over and drop five bombs on it. Can\u2019t reach under a ceiling.',
    weapon: W({ kind: 'airstrike', damage: 34, radius: 32, speed: 0, windFactor: 0.5, knockback: 220, count: 5, targeted: true, uses: 3 }) },
  { id: 'meteor_shower', name: 'Meteor Shower', category: 'weapon', subCategory: 'long_range', cost: { coins: 49800 }, requiredLevel: 15, stats: {}, icon: 'weapon', color: '#ff7a2a',
    description: 'Mark an area and choose a side: five burning meteors flatten it, set everyone they hit on fire, and light oil. Wind does not affect them. Can\u2019t reach under a ceiling. Once per battle.',
    weapon: W({ kind: 'meteors', damage: METEOR_DEFAULTS.damage, radius: METEOR_DEFAULTS.radius, speed: METEOR_DEFAULTS.speed, windFactor: METEOR_DEFAULTS.wind, gravityFactor: 0, knockback: METEOR_DEFAULTS.knockback,
      count: METEOR_DEFAULTS.count, targeted: true, uses: 1, maxUses: 1, status: { id: 'burning', turns: 1, value: METEOR_DEFAULTS.burnDamage } }) },

  // ---------------- Masks ----------------
  { id: 'gas_mask', name: 'Gas Mask', category: 'mask', cost: { coins: 200 }, requiredLevel: 1,
    stats: { armor: 2 }, icon: 'mask_gas', color: '#5d6b4a', description: 'Filters out most toxins.',
    passiveEffect: { id: 'poison_resist', value: 0.8, text: '80% poison protection' } },
  { id: 'panama', name: 'Panama Hat', category: 'mask', cost: { coins: 100 }, requiredLevel: 1,
    stats: { hp: 30, damage: 0, armor: 0 }, icon: 'mask_panama', color: '#e8d8a8', description: 'A light straw hat. Just keeps you going a little longer.' },
  { id: 'medic_cap', name: 'Medic Cap', category: 'mask', cost: { coins: 180 }, requiredLevel: 1,
    stats: { hp: 20 }, icon: 'mask_medic', color: '#ffffff', description: 'Healing works better.',
    passiveEffect: { id: 'heal_bonus', value: 0.4, text: '+40% healing received' } },
  { id: 'tactician_visor', name: 'Tactician Visor', category: 'mask', cost: { coins: 380 }, requiredLevel: 3,
    stats: { critChance: 0.08, damage: 0.05 }, icon: 'mask_visor', color: '#2ad4ff', description: 'See further down the trajectory.',
    passiveEffect: { id: 'aim_assist', value: 1, text: 'Longer trajectory preview' } },
  { id: 'horned_helm', name: 'Horned Helm', category: 'mask', cost: { coins: 420 }, requiredLevel: 4,
    stats: { armor: 6, hp: 30 }, icon: 'mask_horn', color: '#c9b48a', description: 'Heavy, sturdy, intimidating.' },
  { id: 'storm_crown', name: 'Storm Crown', category: 'mask', cost: { coins: 900 }, requiredLevel: 5,
    stats: { damage: 0.15, critChance: 0.05, hp: 20 }, icon: 'mask_crown', color: '#ffd23a', description: 'A crown of storm-forged bronze.',
    passiveEffect: { id: 'freeze_resist', value: 1, text: 'Cannot be frozen' } },

  // Boss trophy masks: earned for 24h by beating the boss
  { id: 'mask_fizzwick', name: "Fizzwick's Goggles", category: 'mask', cost: {}, requiredLevel: 1, shopHidden: true, timedHours: 24,
    stats: { critChance: 0.06, damage: 0.08 }, icon: 'mask_goggles', color: '#2a8ac8', description: 'Trophy from Dr. Fizzwick (24h).',
    passiveEffect: { id: 'poison_immune', value: 1, text: 'Immune to poison' } },
  { id: 'mask_moss', name: 'Spirit Feathers', category: 'mask', cost: {}, requiredLevel: 1, shopHidden: true, timedHours: 24,
    stats: { hp: 50 }, icon: 'mask_feathers', color: '#c89030', description: 'Trophy from Old Moss (24h).',
    passiveEffect: { id: 'heal_bonus', value: 0.6, text: '+60% healing received' } },
  { id: 'mask_grind', name: 'GR-1ND Faceplate', category: 'mask', cost: {}, requiredLevel: 1, shopHidden: true, timedHours: 24,
    stats: { armor: 10, hp: 40 }, icon: 'mask_mech', color: '#ff5a2a', description: 'Trophy from GR-1ND (24h).',
    passiveEffect: { id: 'knockback_resist', value: 0.5, text: '-50% knockback taken' } },
  { id: 'mask_nyx', name: 'Umbral Hood', category: 'mask', cost: {}, requiredLevel: 1, shopHidden: true, timedHours: 24,
    stats: { damage: 0.15, critChance: 0.1 }, icon: 'mask_hood', color: '#4a3a6a', description: 'Trophy from Nyx (24h).',
    passiveEffect: { id: 'lifesteal', value: 0.15, text: 'Heal 15% of damage dealt' } },

  { id: 'mask_skarn', name: 'Rime Kabuto', category: 'mask', cost: {}, requiredLevel: 1, shopHidden: true, timedHours: 24,
    stats: { armor: 6, critChance: 0.08, damage: 0.1 }, icon: 'mask_samurai', color: '#bff0ff', description: 'Trophy from Skarn (24h).',
    passiveEffect: { id: 'freeze_resist', value: 1, text: 'Cannot be frozen' } },
  { id: 'mask_basalt', name: 'Basalt Faceplate', category: 'mask', cost: {}, requiredLevel: 1, shopHidden: true, timedHours: 24,
    stats: { armor: 16, hp: 60 }, icon: 'mask_mech', color: '#ff8a2a', description: 'Trophy from Basalt (24h).',
    passiveEffect: { id: 'knockback_resist', value: 0.6, text: '-60% knockback taken' } },
  { id: 'mask_morrow', name: 'Stormcrow Plumes', category: 'mask', cost: {}, requiredLevel: 1, shopHidden: true, timedHours: 24,
    stats: { critChance: 0.12, damage: 0.12, hp: 30 }, icon: 'mask_feathers', color: '#5ab8ff', description: 'Trophy from Morrow (24h).',
    passiveEffect: { id: 'aim_assist', value: 1, text: 'Longer aiming guide' } },
  { id: 'mask_grub', name: 'Bog Crown Goggles', category: 'mask', cost: {}, requiredLevel: 1, shopHidden: true, timedHours: 24,
    stats: { hp: 90, armor: 6 }, icon: 'mask_goggles', color: '#9ae84a', description: 'Trophy from Grublord (24h).',
    passiveEffect: { id: 'poison_immune', value: 1, text: 'Immune to poison' } },
  { id: 'mask_hollow', name: 'Night Hood', category: 'mask', cost: {}, requiredLevel: 1, shopHidden: true, timedHours: 24,
    stats: { damage: 0.2, critChance: 0.14 }, icon: 'mask_hood', color: '#7a2a3a', description: 'Trophy from Hollow Whisker (24h).',
    passiveEffect: { id: 'lifesteal', value: 0.2, text: 'Heal 20% of damage dealt' } },
  { id: 'mask_gorrak', name: 'Driller Faceplate', category: 'mask', cost: {}, requiredLevel: 1, shopHidden: true, timedHours: 24,
    stats: { armor: 20, hp: 80, damage: 0.08 }, icon: 'mask_mech', color: '#ffd23a', description: 'Trophy from Gorrak (24h).',
    passiveEffect: { id: 'knockback_resist', value: 0.7, text: '-70% knockback taken' } },
  { id: 'mask_pyraxis', name: 'Ember Plumes', category: 'mask', cost: {}, requiredLevel: 1, shopHidden: true, timedHours: 24,
    stats: { damage: 0.25, hp: 60, critChance: 0.08 }, icon: 'mask_feathers', color: '#ff5a1a', description: 'Trophy from Pyraxis (24h).',
    passiveEffect: { id: 'burn_immune', value: 1, text: 'Cannot be burned' } },
  { id: 'mask_abyss', name: 'Abyssal Cowl', category: 'mask', cost: {}, requiredLevel: 1, shopHidden: true, timedHours: 24,
    stats: { damage: 0.3, critChance: 0.15, armor: 10, hp: 60 }, icon: 'mask_hood', color: '#2ad0c8', description: 'Trophy from Vorr (24h).',
    passiveEffect: { id: 'lifesteal', value: 0.25, text: 'Heal 25% of damage dealt' } },

  { id: 'mask_malgrin', name: 'Hex Plumes', category: 'mask', cost: {}, requiredLevel: 1, shopHidden: true, timedHours: 24,
    stats: { damage: 0.28, hp: 80, critChance: 0.1 }, icon: 'mask_feathers', color: '#a05aff', description: 'Trophy from Malgrin (24h).',
    passiveEffect: { id: 'heal_bonus', value: 0.8, text: '+80% healing received' } },
  { id: 'mask_aurex', name: 'Gilded Faceplate', category: 'mask', cost: {}, requiredLevel: 1, shopHidden: true, timedHours: 24,
    stats: { armor: 24, hp: 100, damage: 0.12 }, icon: 'mask_mech', color: '#ffe07a', description: 'Trophy from AUREX (24h).',
    passiveEffect: { id: 'knockback_resist', value: 0.8, text: '-80% knockback taken' } },
  { id: 'mask_morbus', name: 'Miasma Goggles', category: 'mask', cost: {}, requiredLevel: 1, shopHidden: true, timedHours: 24,
    stats: { damage: 0.25, critChance: 0.14, hp: 60 }, icon: 'mask_goggles', color: '#c8ff3a', description: 'Trophy from Dr. Morbus (24h).',
    passiveEffect: { id: 'poison_immune', value: 1, text: 'Immune to poison' } },

  // Co-op exclusives: earned for good by beating co-op bosses with a friend (first clear of every third co-op boss)
  { id: 'coop_twin_goggles', name: 'Twinlink Goggles', category: 'mask', cost: {}, requiredLevel: 1, shopHidden: true,
    stats: { hp: 60, critChance: 0.08, damage: 0.1 }, icon: 'mask_goggles', color: '#ff9ad8', description: 'Co-op exclusive. Two lenses, one aim.',
    passiveEffect: { id: 'poison_resist', value: 0.5, text: '+50% poison protection' } },
  { id: 'coop_bond_plate', name: 'Bondforged Faceplate', category: 'mask', cost: {}, requiredLevel: 1, shopHidden: true,
    stats: { armor: 18, hp: 90 }, icon: 'mask_mech', color: '#7affc8', description: 'Co-op exclusive. Riveted by two smiths.',
    passiveEffect: { id: 'knockback_resist', value: 0.6, text: '-60% knockback taken' } },
  { id: 'coop_pact_hood', name: 'Pact Hood', category: 'mask', cost: {}, requiredLevel: 1, shopHidden: true,
    stats: { damage: 0.22, critChance: 0.12, hp: 50 }, icon: 'mask_hood', color: '#e8e0ff', description: 'Co-op exclusive. Sworn to a friend.',
    passiveEffect: { id: 'lifesteal', value: 0.18, text: 'Heal 18% of damage dealt' } },
  { id: 'coop_kin_plumes', name: 'Kindred Plumes', category: 'mask', cost: {}, requiredLevel: 1, shopHidden: true,
    stats: { damage: 0.26, hp: 90, critChance: 0.1 }, icon: 'mask_feathers', color: '#ffe85a', description: 'Co-op exclusive. Feathers from two wings.',
    passiveEffect: { id: 'heal_bonus', value: 0.7, text: '+70% healing received' } },
  { id: 'coop_allied_crown', name: 'Allied Crown', category: 'mask', cost: {}, requiredLevel: 1, shopHidden: true,
    stats: { damage: 0.3, critChance: 0.14, armor: 14, hp: 110 }, icon: 'mask_crown', color: '#5ad8ff', description: 'Co-op exclusive. Worn by those who never fight alone.',
    passiveEffect: { id: 'freeze_resist', value: 1, text: 'Cannot be frozen' } },

  // Chest masks: the ability, and the small stats every mask has (see the rule below)
  { id: 'phoenix_mask', name: 'Phoenix Mask', category: 'mask', cost: {}, requiredLevel: 1, shopHidden: true, chestOnly: true,
    stats: {}, icon: 'mask_phoenix', color: '#f7a92e', description: 'It has burned down a hundred times. It does not mind.',
    passiveEffect: { id: 'rebirth', value: PHOENIX.hp, text: `Rebirth: once per match, a hit that would knock you out leaves you with ${pc(PHOENIX.hp)} of your max HP, and you burst into flames that deal ${PHOENIX.damage} damage to everyone near you` } },
  { id: 'burning_skull', name: 'Burning Skeleton Mask', category: 'mask', cost: {}, requiredLevel: 1, shopHidden: true, chestOnly: true,
    stats: {}, icon: 'mask_skull', color: '#58e07a', description: 'The grin stays on. So does the fire.',
    passiveEffect: { id: 'ghost_fire', value: SKULL.damage, text: `Ghost Fire: your explosions set enemies on fire (${SKULL.damage} damage at the start of their next ${SKULL.turns} turns). You are immune to fire and burning` } },

  // Workbench-crafted masks (combine two masks)
  { id: 'plague_visage', name: 'Plague Visage', category: 'mask', cost: {}, requiredLevel: 4, shopHidden: true,
    stats: { hp: 40, armor: 3 }, icon: 'mask_plague', color: '#3c3a34', description: 'Beaked leather mask, filters and herbs sewn in.',
    passiveEffect: { id: 'poison_immune', value: 1, text: 'Immune to poison' } },
  { id: 'warlord_helm', name: 'Warlord Helm', category: 'mask', cost: {}, requiredLevel: 6, shopHidden: true,
    stats: { armor: 8, damage: 0.08, critChance: 0.06, hp: 30 }, icon: 'mask_warlord', color: '#8a7a5a', description: 'Riveted iron, a war-leader\u2019s crest.',
    passiveEffect: { id: 'knockback_resist', value: 0.35, text: '-35% knockback taken' } },

  // ---------------- Artifacts (held in hand) ----------------
  { id: 'vampire_fang', name: 'Vampire Fang', category: 'artifact', cost: { coins: 360 }, requiredLevel: 2,
    stats: {}, icon: 'fang', color: '#d23a4a', description: 'Drink a little of every hit.',
    passiveEffect: { id: 'lifesteal', value: 0.08, text: 'Heal 8% of damage dealt' } },
  { id: 'heavy_core', name: 'Heavy Shield', category: 'artifact', cost: { coins: 320 }, requiredLevel: 2,
    stats: { armor: 4, mobility: -0.08 }, icon: 'core', color: '#7a7f8a', description: 'A thick riveted iron shield. Hard to push around.',
    passiveEffect: { id: 'knockback_resist', value: 0.5, text: '-50% knockback taken' } },
  { id: 'wind_feather', name: 'Wind Feather', category: 'artifact', cost: { coins: 220 }, requiredLevel: 1,
    stats: { mobility: 0.15 }, icon: 'feather', color: '#bfe8ff', description: 'Light on your feet.',
    passiveEffect: { id: 'jump_bonus', value: 0.35, text: '+35% jump height' } },
  { id: 'thorn_idol', name: 'Thorn Idol', category: 'artifact', cost: { coins: 520 }, requiredLevel: 5,
    stats: { armor: 2 }, icon: 'skull', color: '#7a9a3a', description: 'Attackers get pricked.',
    passiveEffect: { id: 'thorns', value: 0.1, text: 'Reflect 10% of damage taken' } },
  { id: 'shadow_eye', name: 'Shadow Eye', category: 'artifact', cost: { coins: 1100 }, requiredLevel: 6,
    stats: { critChance: 0.12, damage: 0.08 }, icon: 'eye', color: '#b06aff', description: 'A cold, watchful gem from the Umbral Spires.' },

  // Chest artifacts. The staff's weaker attacks are worked out in rpg/progression.ts, as they are a share of all your damage
  { id: 'wooden_staff', name: 'Wooden Staff', category: 'artifact', cost: {}, requiredLevel: 1, shopHidden: true, chestOnly: true,
    stats: {}, icon: 'staff', color: '#8a5a34', description: 'Gnarled, leafy, and still growing.',
    passiveEffect: { id: 'natures_mend', value: STAFF.heal, text: `Nature\u2019s Mend: heals ${STAFF.heal} HP at the start of each of your turns. Your attacks deal ${pc(STAFF.damageCut)} less damage` } },
  { id: 'spirit_lantern', name: 'Lantern', category: 'artifact', cost: {}, requiredLevel: 1, shopHidden: true, chestOnly: true,
    stats: { critChance: LANTERN.critChance }, icon: 'lantern', color: '#f2b632', description: 'A small blue spirit lives inside. It knows the way.',
    passiveEffect: { id: 'guiding_light', value: LANTERN.windCut, text: `Guiding Light: wind moves your shots ${pc(LANTERN.windCut)} less, mines and traps glow blue for you, and crit chance is ${pc(LANTERN.critChance)} higher` } },

  // Workbench-crafted artifacts
  { id: 'blood_idol', name: 'Blood Idol', category: 'artifact', cost: {}, requiredLevel: 6, shopHidden: true,
    stats: { damage: 0.06, armor: 4 }, icon: 'idol_blood', color: '#9a2a32', description: 'Carved bone bound in red iron.',
    passiveEffect: { id: 'lifesteal', value: 0.15, text: 'Heal 15% of damage dealt' } },
  { id: 'titan_core', name: 'Titan Shield', category: 'artifact', cost: {}, requiredLevel: 5, shopHidden: true,
    stats: { armor: 5, hp: 40, mobility: 0.05 }, icon: 'core_titan', color: '#5a8ab0', description: 'A gilded blue-steel tower shield with a glowing heart-stone.',
    passiveEffect: { id: 'knockback_resist', value: 0.7, text: '-70% knockback taken' } },

  // ---------------- Materials (used in the Forge, not equippable) ----------------
  { id: 'scrap', name: 'Scrap', category: 'material', cost: {}, shopHidden: true, requiredLevel: 1, stats: {}, icon: 'scrap', color: '#9aa0a8', description: 'Bolts and bits.' },
  { id: 'toxin', name: 'Toxin Vial', category: 'material', cost: {}, shopHidden: true, requiredLevel: 1, stats: {}, icon: 'toxin', color: '#8fff3a', description: 'Handle with gloves.' },
  { id: 'crystal', name: 'Frost Crystal', category: 'material', cost: {}, shopHidden: true, requiredLevel: 2, stats: {}, icon: 'crystal', color: '#8af0ff', description: 'Cold to the touch.' },
  { id: 'core', name: 'Power Core', category: 'material', cost: {}, shopHidden: true, requiredLevel: 3, stats: {}, icon: 'gem', color: '#ff5aa8', description: 'Hums with energy. A rare find in supply crates.' },
  { id: 'powder', name: 'Blast Powder', category: 'material', cost: {}, shopHidden: true, requiredLevel: 1, stats: {}, icon: 'powder', color: '#3a3430', description: 'A tied sack of black powder. Keep it dry.' },
  { id: 'wire', name: 'Copper Wire', category: 'material', cost: {}, shopHidden: true, requiredLevel: 1, stats: {}, icon: 'wire', color: '#d07a3a', description: 'A coil of bright copper on a wooden spool.' },
  { id: 'hide', name: 'Beast Hide', category: 'material', cost: {}, shopHidden: true, requiredLevel: 1, stats: {}, icon: 'hide', color: '#9a6a3a', description: 'Tough tanned leather, stitched at the edges.' },
  { id: 'oil', name: 'Lamp Oil', category: 'material', cost: {}, shopHidden: true, requiredLevel: 1, stats: {}, icon: 'oil', color: '#c8a030', description: 'A dented tin of thick amber oil.' },
  { id: 'ember', name: 'Ember Shard', category: 'material', cost: {}, shopHidden: true, requiredLevel: 1, stats: {}, icon: 'crystal', color: '#ff6a1a', description: 'Still warm. Glows in the dark.' },
  { id: 'storm', name: 'Storm Glass', category: 'material', cost: {}, shopHidden: true, requiredLevel: 1, stats: {}, icon: 'gem', color: '#6a8aff', description: 'Lightning trapped in glass. Very rare.' },
];

// ---------------- catalog rules applied once at load ----------------

/** An upgraded weapon has as many uses as the weapon it is made from: an unlimited one (Bazooka) stays unlimited (Plasma Launcher). */
for (let changed = true; changed;) {
  changed = false;
  for (const r of RECIPES) {
    const from = ITEMS.find((i) => i.id === r.inputs[0])?.weapon, to = ITEMS.find((i) => i.id === r.output);
    if (from?.uses === -1 && to?.weapon && to.weapon.uses !== -1) {
      to.weapon.uses = -1;
      to.description = `${to.description.replace(/\s*$/, '')} Never runs out.`;
      changed = true;
    }
  }
}

/** Every limited weapon can be bought up to this many times; each purchase adds one use per battle. */
export const MAX_BUY_USES = 4;

/** Most uses per battle a limited weapon can be bought up to (Bubble Shield: 1). */
export const maxUses = (it: Item | undefined): number => Math.max(1, it?.weapon?.maxUses ?? MAX_BUY_USES);

/** Uses per battle a weapon comes with when first bought. */
export const startUses = (it: Item | undefined): number => (it?.weapon?.uses === -1 ? -1 : Math.max(1, it?.weapon?.startUses ?? 1));

/** Shop prices were too low: weapons x2.5, masks and artifacts x3 (rounded to 10). */
const PRICE_MULT: Record<string, number> = { weapon: 2.5, mask: 3, artifact: 3 };
const NEW_PRICED = new Set(['hammer', 'dynamite', 'drill', 'molotov', 'oil_barrel',
  'meteor_shower']); // from the economy calculator: 480 minutes of play (Epic) at 6,225 coins an hour
for (const it of ITEMS) {
  const m = PRICE_MULT[it.category];
  if (m && it.cost.coins && !NEW_PRICED.has(it.id)) it.cost = { ...it.cost, coins: Math.round((it.cost.coins * m) / 10) * 10 };
}

/** Hand-set shop prices (and unlock levels) that override the rules above. */
const SET_PRICE: Record<string, { coins: number; level?: number }> = {
  jetpack: { coins: 750 }, drill: { coins: 600, level: 3 }, poison_grenade: { coins: 1300 }, bubble_shield: { coins: 1100, level: 5 },
  medic_cap: { coins: 2000 }, panama: { coins: 600 }, gas_mask: { coins: 2200 }, tactician_visor: { coins: 2500 },
  vampire_fang: { coins: 2200 }, shadow_eye: { coins: 2700 }, medkit: { coins: 2000 },
};
for (const [id, v] of Object.entries(SET_PRICE)) {
  const it = ITEMS.find((i) => i.id === id)!;
  it.cost = { coins: v.coins };
  if (v.level) it.requiredLevel = v.level;
}

/** Every mask gives some health, damage and armor (trophy masks a little more). */
for (const it of ITEMS) {
  if (it.category !== 'mask') continue;
  const big = !!it.timedHours;
  it.stats = { ...it.stats, hp: it.stats.hp ?? (big ? 40 : 20), damage: it.stats.damage ?? (big ? 0.08 : 0.04), armor: it.stats.armor ?? (big ? 5 : 2) };
}

/** Fixed stats that win over the merged ones. */
const MERGE_OVERRIDES: Record<string, StatBlock> = { blood_idol: { armor: 4 } };

/** Crafted masks and artifacts carry the stats of both items they were made from, 15% stronger. */
for (const r of RECIPES) {
  const out = ITEMS.find((i) => i.id === r.output);
  if (!out || (out.category !== 'mask' && out.category !== 'artifact')) continue;
  const sum: StatBlock = {};
  for (const id of r.inputs) {
    const src = ITEMS.find((i) => i.id === id);
    for (const [k, v] of Object.entries(src?.stats ?? {}) as [keyof StatBlock, number][]) sum[k] = (sum[k] ?? 0) + v;
  }
  const better: StatBlock = {};
  for (const [k, v] of Object.entries(sum) as [keyof StatBlock, number][]) {
    const x = v >= 0 ? v * 1.15 : v * 0.85;
    better[k] = k === 'hp' || k === 'armor' ? Math.round(x) : Math.round(x * 1000) / 1000;
  }
  out.stats = { ...better, ...MERGE_OVERRIDES[out.id] };
}

const BY_ID = new Map(ITEMS.map((i) => [i.id, i]));

export function getItem(id: string): Item | undefined {
  return BY_ID.get(id);
}

/** Throws for unknown ids: use where an id is known to be valid (catalog-internal). */
export function item(id: string): Item {
  const it = BY_ID.get(id);
  if (!it) throw new Error(`Unknown item id: ${id}`);
  return it;
}

export const isWeapon = (it: Item | undefined): it is Item & { weapon: WeaponSpec } => !!it && it.category === 'weapon' && !!it.weapon;

export const SUBCATEGORY_LABEL: Record<string, string> = {
  close_range: 'Close Range',
  special: 'Special',
  long_range: 'Long Range',
};

/** The chest-only weapons (see `special` in types.ts), in the order they are shown. */
export const SPECIALS: Item[] = ITEMS.filter((it) => it.special);

/** Starter kit owned by every new profile. */
export const STARTER_ITEMS = ['bazooka', 'grapple', 'grenade', 'shotgun', 'hunting_rifle', 'wrench'];

/** Price in coin-equivalents (1 gem = 150 coins), used to rank items from cheap to premium. */
export const priceValue = (it: Item): number => {
  const base = it.cost.coins ?? 0;
  // workshop-only weapons have no shop price; rank them above everything they are built from
  return base || (it.shopHidden && it.category === 'weapon' ? 1000 + (it.weapon?.uses ?? 0) * 100 : 0);
};
