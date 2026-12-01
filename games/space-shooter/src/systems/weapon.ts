/**
 * The ship's weapon: a single laser at the start of every level and every life, upgraded by power-ups until the ship is
 * destroyed or the level ends.
 */
import { MAX_ROCKETS, ROCKETS_PER_PICKUP, type PowerUpId } from './powerUps';

/** The upgrades the ship's weapon has. */
export interface WeaponState {
  split: boolean; // 3-Split Laser: each laser splits in three once it climbs past the walls
  double: boolean; // Double Laser: each laser hits twice as hard (one shot destroys a special alien) and looks longer
  rockets: number; // Guided Rockets left; while any are left, firing launches one instead of a laser
}

/** The weapon every level and every new life starts with: one plain laser at a time. */
export const BASIC_WEAPON: Readonly<WeaponState> = { split: false, double: false, rockets: 0 };

/** Damage of a plain laser; a basic alien has 1 hit point and a special alien 2. */
export const LASER_POWER = 1;
/** Damage of a Double Laser. */
export const DOUBLE_LASER_POWER = 2;
/** Time between two laser shots while fire is held, ms. */
export const LASER_COOLDOWN_MS = 300;
/** Time between two rocket launches while fire is held, ms. */
export const ROCKET_COOLDOWN_MS = 420;
/** Angle between the middle beam of a split laser and each side beam, radians (about 15 degrees). */
export const SPLIT_ANGLE = 0.26;

/**
 * The weapon after collecting a power-up. Power-ups that are not weapon upgrades leave it as it is.
 *
 * @param weapon - The weapon before; it is not modified.
 * @param powerUp - The power-up collected.
 * @returns A new weapon state: the split or double upgrade switched on, or three more rockets (up to `MAX_ROCKETS`).
 */
export function upgradeWeapon(weapon: WeaponState, powerUp: PowerUpId): WeaponState {
  switch (powerUp) {
    case 'split':
      return { ...weapon, split: true };
    case 'double':
      return { ...weapon, double: true };
    case 'rocket':
      return { ...weapon, rockets: Math.min(MAX_ROCKETS, weapon.rockets + ROCKETS_PER_PICKUP) };
    default:
      return { ...weapon };
  }
}

/** What one pull of the trigger fires. */
export interface ShotPlan {
  kind: 'laser' | 'rocket';
  power: number; // damage of a laser (a rocket destroys any alien it hits)
  long: boolean; // true for the longer-looking Double Laser beam
  canSplit: boolean; // true when the laser splits in three past the walls
  cooldownMs: number; // time before the next shot may be fired, ms
}

/**
 * Works out what the trigger fires: a rocket while any are left, otherwise a laser with the weapon's upgrades.
 *
 * @param weapon - The weapon before firing; it is not modified.
 * @returns The shot, and the weapon after it (one rocket fewer when a rocket was fired).
 */
export function planShot(weapon: WeaponState): { shot: ShotPlan; weapon: WeaponState } {
  if (weapon.rockets > 0) {
    return {
      shot: { kind: 'rocket', power: DOUBLE_LASER_POWER, long: false, canSplit: false, cooldownMs: ROCKET_COOLDOWN_MS },
      weapon: { ...weapon, rockets: weapon.rockets - 1 },
    };
  }
  return {
    shot: {
      kind: 'laser',
      power: weapon.double ? DOUBLE_LASER_POWER : LASER_POWER,
      long: weapon.double,
      canSplit: weapon.split,
      cooldownMs: LASER_COOLDOWN_MS,
    },
    weapon: { ...weapon },
  };
}

/** A velocity, px per second. */
export interface Velocity {
  vx: number;
  vy: number;
}

/**
 * The velocities of the three beams a split laser becomes: the original, and one turned each way by `angle`.
 *
 * @param vx - Horizontal velocity of the laser, px/s.
 * @param vy - Vertical velocity of the laser, px/s (negative is upward).
 * @param angle - Turn of each side beam, radians.
 * @returns The left beam, the middle beam (unchanged) and the right beam, all at the original speed.
 */
export function splitVelocities(vx: number, vy: number, angle: number): [Velocity, Velocity, Velocity] {
  /**
   * The velocity turned by an angle.
   *
   * @param turn - Rotation, radians; positive turns an upward beam to the right.
   * @returns The rotated velocity.
   */
  const rotate = (turn: number): Velocity => {
    const cos = Math.cos(turn);
    const sin = Math.sin(turn);
    return { vx: vx * cos - vy * sin, vy: vx * sin + vy * cos };
  };
  return [rotate(-angle), { vx, vy }, rotate(angle)];
}
