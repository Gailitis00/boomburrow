/**
 * How fast jumps and backflips play, in seconds. The path through the air stays the same, so heights and distances
 * don't depend on these. Falls and characters thrown by a hit are not affected.
 */
export const JUMP_PACE = {
  /** knees bend before leaving the ground */
  crouch: 0.06, flipCrouch: 0.07,
  /** the flight runs this much faster */
  air: 1.15,
  /** squashed after landing, then back to normal */
  squash: 0.08, recover: 0.1,
};

/**
 * The numbers of the backflip in one place. Speeds are in px/s; a character is 30 px tall and gravity is 900 px/s².
 * The backflip test level (Settings > Backflip test) has sliders for them.
 * Both players of a co-op fight must run the same values, so change them here, not during a fight.
 */
export interface JumpSettings {
  /** launch speed upwards. The height is this squared / 1800, so 340 goes up 64 px (a normal jump: 260, 38 px) */
  backflipUpSpeed: number;
  /** speed backwards, the same during the whole flight */
  backflipBackSpeed: number;
  /** holding left or right in the air changes the backward speed by up to this share */
  backflipAirControl: number;
  /** full turns in the air. Only for show; a flight too short for them (a low ceiling, a high ledge) gets fewer */
  backflipTurns: number;
}

export const JUMP_DEFAULTS: Readonly<JumpSettings> = {
  backflipUpSpeed: 340,
  backflipBackSpeed: 54,
  backflipAirControl: 0.2,
  backflipTurns: 2,
};

/** The values in use. Only the test level changes them, and it puts the defaults back when you leave. */
export const JUMP: JumpSettings = { ...JUMP_DEFAULTS };

/** A turn of a backflip never takes less than this, in seconds, or it is only a blur. */
const FASTEST_TURN = 0.2;
/** How many full turns fit into a flight of `time` seconds. */
export const flipTurns = (time: number): number => Math.max(1, Math.min(JUMP.backflipTurns, Math.floor(time / FASTEST_TURN)));
/** Angle of a backflip at `done` (0 to 1) of its time: slow out of the launch, fast while tucked, slow into the landing. */
export const flipAngle = (done: number, turns: number): number => turns * (Math.PI * 2 * done - 0.35 * Math.sin(Math.PI * 2 * done));
export const resetJump = (): void => { Object.assign(JUMP, JUMP_DEFAULTS); };
