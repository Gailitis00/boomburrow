/**
 * Every number of the grappling hook in one place. Lengths are in world px, times in seconds, speeds in px/s.
 * The rope practice level (Settings > Rope practice) has sliders for the main ones.
 * Both players of a co-op fight must run the same values, so change them here, not during a fight.
 */
export interface RopeSettings {
  /** longest rope, as a share of the map width */
  maxLength: number;
  /** shortest rope: how close you can pull yourself to the hook */
  minLength: number;
  /** hooks you can fire in one turn */
  hooksPerTurn: number;
  hookSpeed: number;
  /** a hook that would miss everything snaps to an edge this close to its path */
  aimAssist: number;
  /** push of LEFT/RIGHT while hanging, px/s² (gravity is 900) */
  swingForce: number;
  /** how fast UP/DOWN change the rope length */
  reelSpeed: number;
  /** share of the speed lost to the air each second */
  airDrag: number;
  maxSpeed: number;
  /** share of the speed kept when you hit a wall */
  bounce: number;
  /** a fall only starts to count this long after letting go */
  noFallDamageTime: number;
  /**
   * 'drop': while hanging you can let one dynamite or grenade fall, and that is your attack for the turn.
   * 'endsRope': any weapon works, but attacking lets go of the rope first.
   */
  attackWhileHanging: 'drop' | 'endsRope';
  /** letting go faster than this does a backflip */
  backflipSpeed: number;
  /** speed lines and the camera zoom start at this speed */
  fastSpeed: number;
  /** camera zoom at full speed (1 = no change) */
  fastZoom: number;
}

export const ROPE_DEFAULTS: Readonly<RopeSettings> = {
  maxLength: 0.3,
  minLength: 26,
  hooksPerTurn: 6,
  hookSpeed: 2600,
  aimAssist: 10,
  swingForce: 460,
  reelSpeed: 260,
  airDrag: 0.1,
  maxSpeed: 1100,
  bounce: 0.35,
  noFallDamageTime: 1,
  attackWhileHanging: 'drop',
  backflipSpeed: 480,
  fastSpeed: 420,
  fastZoom: 0.72,
};

/** The values in use. Only the practice level changes them, and it puts the defaults back when you leave. */
export const ROPE: RopeSettings = { ...ROPE_DEFAULTS };
export const resetRope = (): void => { Object.assign(ROPE, ROPE_DEFAULTS); };
