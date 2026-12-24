/**
 * The numbers of the backflip in one place. Speeds are in px/s; a character is 30 px tall and gravity is 900 px/s².
 * The backflip test level (Settings > Backflip test) has sliders for them.
 * Both players of a co-op fight must run the same values, so change them here, not during a fight.
 */
export interface JumpSettings {
  /** launch speed upwards. The height is this squared / 1800, so 425 goes up 100 px (a normal jump: 260, 38 px) */
  backflipUpSpeed: number;
  /** speed backwards, the same during the whole flight */
  backflipBackSpeed: number;
  /** holding left or right in the air changes the backward speed by up to this share */
  backflipAirControl: number;
}

export const JUMP_DEFAULTS: Readonly<JumpSettings> = {
  backflipUpSpeed: 425,
  backflipBackSpeed: 47,
  backflipAirControl: 0.2,
};

/** The values in use. Only the test level changes them, and it puts the defaults back when you leave. */
export const JUMP: JumpSettings = { ...JUMP_DEFAULTS };
export const resetJump = (): void => { Object.assign(JUMP, JUMP_DEFAULTS); };
