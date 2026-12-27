/**
 * How fast the game plays and how it feels: every speed and duration in one place. Times are in seconds.
 * `gameSpeed` speeds up or slows down everything together; the slider in Settings changes it too.
 * Damage, ranges and jump heights are not here: the numbers below change when things happen, not where they land.
 * Both players of a co-op fight must run the same values, so change them here, not during a fight.
 */
export const PACE_DEFAULTS = {
  /** everything at once: 1.2 = 20% faster */
  gameSpeed: 1,
  walk: {
    /** px/s for a character with normal mobility */
    speed: 104,
    /** both feet once, at full speed. The legs keep time with the real speed */
    cycle: 0.26,
    /** standing to full speed, and full speed to standing */
    speedUp: 0.06, slowDown: 0.08,
    /** share of the full speed the very first step has */
    firstStep: 0.35,
  },
  jump: {
    crouch: 0.06, flipCrouch: 0.07,
    /** jumps and falls run this much faster along the same path */
    airSpeed: 1.15,
    /** squashed after landing, then back to normal */
    squash: 0.08, recover: 0.1,
    /** Jump pressed this long before landing still counts, and this long after walking off an edge */
    early: 0.12, late: 0.08,
    /** holding against a jump shortens it by up to this share */
    brake: 0.45,
  },
  idle: { breath: 1.6, blinkMin: 3, blinkMax: 5, blink: 0.12 },
  hit: { flash: 0.08, shake: 0.15, face: 0.3 },
  weapon: {
    /** old one out, new one in */
    switch: 0.12,
    /** how far the weapon swings past the aim, radians */
    overshoot: 0.06,
  },
  turn: {
    /** before the first turn */
    start: 0.6,
    /** the "Your turn!" sign. You can move from the first moment */
    banner: 0.8,
    /** after a shot: time to run away, and how soon the turn ends if you stand still */
    runAway: 3, standStill: 0.5,
    /** the same for bots, who never run */
    botRunAway: 0.1,
    /** the next turn starts this long after everyone stands still: time to take in what the shot did */
    settle: 0.8,
    /** a hit is shown for at least this long */
    showHit: 0.4,
    /** the longest wait for things that only roll, slide or fall. Characters in the air, lit fuses and burning always finish */
    maxWait: 0.8,
  },
  shot: {
    /** flies this much faster along the same path */
    speed: 1.2,
  },
  camera: {
    /** to the next character, eased in and out */
    turn: 0.5,
    /** how tightly it follows a character and a shot (higher = tighter) */
    follow: 8, shot: 14,
    zoom: 0.3,
    /** it stays on an explosion for this long, unless you move or the next turn starts */
    impact: 2,
  },
  bot: {
    think: { easy: 0.6, medium: 0.5, hard: 0.4, boss: 0.5 },
    /** radians and share of full power per second */
    aim: 5, charge: 1.7,
    /** after walking, before using an ability or item, before firing, between two shots, after teleporting */
    afterWalk: 0.12, beforeUse: 0.25, beforeShot: 0.1, betweenShots: 0.4, afterTeleport: 0.4,
  },
  numbers: {
    /** the jump and bounce of a damage number; then it stands still to be read until `gone` */
    damage: 0.4, gone: 1.3,
    hpBar: 0.4,
  },
  menu: { open: 0.18, close: 0.15 },
  impact: {
    /** damage in one hit that stops time for a moment */
    bigHit: 50, stop: 0.15,
    /** the hit that ends the fight: how slow, and for how long */
    finalSpeed: 0.3, finalTime: 0.6,
    /** from the end of the fight to the results */
    results: 1,
  },
};
export type Pace = typeof PACE_DEFAULTS;

/** The values in use. */
export const PACE: Pace = structuredClone(PACE_DEFAULTS);

/** The slider's limits. */
export const SPEED_RANGE = { min: 0.5, max: 2 };

/** Set the speed of everything, and hand the menu times to the style sheets. */
export function setGameSpeed(v: number | undefined): void {
  PACE.gameSpeed = v && Number.isFinite(v) ? Math.min(SPEED_RANGE.max, Math.max(SPEED_RANGE.min, v)) : PACE_DEFAULTS.gameSpeed;
  if (typeof document === 'undefined') return;
  const css = document.documentElement.style;
  css.setProperty('--menu-open', `${PACE.menu.open / PACE.gameSpeed}s`);
  css.setProperty('--menu-close', `${PACE.menu.close / PACE.gameSpeed}s`);
}
