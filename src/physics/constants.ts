/**
 * Single source of truth for simulation constants.
 * Player projectiles, bot aiming solver and trajectory preview all import these,
 * so what the AI predicts is exactly what the engine simulates.
 */
export const PHYS = {
  /** fixed simulation step (seconds) */
  DT: 1 / 120,
  /** max frame time fed into the accumulator (avoids spiral of death after tab switch) */
  MAX_FRAME: 0.1,
  GRAVITY: 560, // px/s^2
  /** horizontal acceleration at wind = +-1 for a windFactor 1 projectile */
  WIND_ACCEL: 190,
  /** linear air drag coefficient (1/s) */
  DRAG: 0.08,
  /** max swept-collision sample spacing in px */
  SWEEP_STEP: 2,
  /** projectile lifetime cap (s) */
  MAX_FLIGHT: 14,
  /** minimum launch power, guards zero-velocity shots */
  MIN_POWER: 0.06,
  // Characters
  CHAR_GRAVITY: 900,
  WALK_SPEED: 80,
  MAX_STEP_UP: 7,
  /** slope (from vertical normal) beyond which characters slide, radians */
  SLIDE_ANGLE: (58 * Math.PI) / 180,
  JUMP_VX: 175,
  JUMP_VY: -260,
  TURN_TIME: 35,
  RETREAT_TIME: 3,
  JETPACK_THRUST: 1500,
  OUT_OF_BOUNDS_MARGIN: 300,
  // Grappling hook (ninja rope)
  ROPE_MAX: 480,
  ROPE_HOOK_SPEED: 1500,
  ROPE_CLIMB: 220, // px/s when shortening/lengthening
  ROPE_SWING: 520, // tangential acceleration from A/D
  ROPE_MIN: 18,
} as const;
