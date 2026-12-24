/**
 * Every number of the Oil Barrel in one place. Lengths are in world px, times in seconds, speeds in px/s.
 * The barrel test level (Settings > Barrel test) has sliders for the main ones.
 * Both players of a co-op fight must run the same values, so change them here, not during a fight.
 */
export interface BarrelSettings {
  /** barrels you can place in one turn */
  perTurn: number;
  /** barrels you get for one battle */
  perBattle: number;
  /** barrels of one player standing on the map at once */
  maxOnMap: number;
  /** how far in front of the character it is carried, and so put down */
  carry: number;
  /** seconds it takes to put one down; you stand still for it */
  placeTime: number;
  damage: number;
  radius: number;
  knockback: number;
  /** size of the hole in the ground (smaller than the blast) */
  crater: number;
  /** on fire: how long it flashes red before it explodes */
  fireDelay: number;
  /** shot: the "ping" is heard this long before the bang */
  pingDelay: number;
  /** caught in another explosion: a tiny wait, so you can see a chain run along */
  chainDelay: number;
  /** half the width of the burning puddle */
  puddle: number;
  /** rounds the puddle burns */
  burnTurns: number;
  /** burn damage at the start of each turn for whoever stands in it */
  burnDamage: number;
  /** other fire (Molotov, Dragon's Breath) hurts an Oiled character this much more */
  oiledFire: number;
  /** half the width of the oil that floats up when a barrel sinks */
  slick: number;
  /** rounds floating oil stays when nobody lights it */
  slickTurns: number;
  /** size of the rolling body */
  size: number;
  gravity: number;
  /** share of the speed kept when it bounces */
  bounce: number;
  /** slowing down on the ground, px/s²: higher = needs a steeper slope to roll (500 = about 34 degrees, 150 = about 10) */
  friction: number;
  /** share of the rolling speed lost each second */
  rollDrag: number;
  maxSpeed: number;
  /** explosions that don't reach a barrel push it away up to this many times their radius */
  pushReach: number;
  /** speed from such a push */
  push: number;
  /** speed from a War Hammer hit */
  hammerKnock: number;
  /** speed from a wrench, as a share of its knockback */
  meleeKnock: number;
}

export const BARREL_DEFAULTS: Readonly<BarrelSettings> = {
  perTurn: 1,
  perBattle: 2,
  maxOnMap: 3,
  carry: 22,
  placeTime: 0.45,
  damage: 35,
  radius: 80,
  knockback: 360,
  crater: 45,
  fireDelay: 0.5,
  pingDelay: 0.08,
  chainDelay: 0.14,
  puddle: 62,
  burnTurns: 2,
  burnDamage: 10,
  oiledFire: 0.5,
  slick: 70,
  slickTurns: 3,
  size: 15,
  gravity: 900,
  bounce: 0.3,
  friction: 500,
  rollDrag: 0.35,
  maxSpeed: 900,
  pushReach: 2,
  push: 260,
  hammerKnock: 620,
  meleeKnock: 0.7,
};

/** The values in use. Only the test level changes them, and it puts the defaults back when you leave. */
export const BARREL: BarrelSettings = { ...BARREL_DEFAULTS };
export const resetBarrel = (): void => { Object.assign(BARREL, BARREL_DEFAULTS); };
