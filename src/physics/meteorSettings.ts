/**
 * Every number of the Meteor Shower in one place. Lengths are in world px, times in seconds, speeds in px/s.
 * The meteor test level (Settings > Meteor test) has sliders for the main ones.
 * Both players of a co-op fight must run the same values, so change them here, not during a fight.
 * How often it can be used, its level and its price are with the other weapons in data/items.ts.
 */
export interface MeteorSettings {
  /** how many rocks fall */
  count: number;
  /** width of the marked area */
  spread: number;
  /** damage of one meteor at the center */
  damage: number;
  /** size of the blast */
  radius: number;
  /** size of the hole in the ground */
  crater: number;
  knockback: number;
  /** time between two meteors: 6 meteors, 0.4 s apart, land over 2 seconds */
  delay: number;
  /** dark sky and rumble before the first one is on its way */
  warning: number;
  /** falling speed */
  speed: number;
  /** how far they come in from the side for each px they fall (0 = straight down) */
  slant: number;
  /** how much wind pushes them (1 = as much as a Bazooka rocket) */
  wind: number;
  /** burning embers around each crater */
  embers: number;
  /** turns the embers keep burning after the one they fell in */
  emberTurns: number;
  /** burn damage at the start of the turn, for whoever was hit or stands in embers */
  burnDamage: number;
  /** screen shake of the first hit, and how much each next hit adds */
  shake: number;
  shakeGrow: number;
  /** speed of the game while the last meteor hits (1 = no slow motion; co-op never slows down) */
  slowMotion: number;
}

export const METEOR_DEFAULTS: Readonly<MeteorSettings> = {
  count: 6,
  spread: 300,
  damage: 25,
  radius: 46, // the Bazooka's
  crater: 46,
  knockback: 260,
  delay: 0.4,
  warning: 1.4,
  speed: 620,
  slant: 0.45,
  wind: 0.25,
  embers: 3,
  emberTurns: 1,
  burnDamage: 6,
  shake: 11,
  shakeGrow: 3,
  slowMotion: 0.3,
};

/** The values in use. Only the test level changes them, and it puts the defaults back when you leave. */
export const METEOR: MeteorSettings = { ...METEOR_DEFAULTS };
export const resetMeteor = (): void => { Object.assign(METEOR, METEOR_DEFAULTS); };
