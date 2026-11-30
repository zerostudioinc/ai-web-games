/**
 * Gamepad stick helpers that need no Phaser, so they can be unit tested.
 */

/** A direction a menu can be moved in. */
export type MenuDirection = 'left' | 'right' | 'up' | 'down';

/** How far a stick must lean before it moves the ship (0 to 1); smaller readings are resting drift. */
export const STICK_DEAD_ZONE = 0.2;

/**
 * Turns one stick axis into a steering amount, ignoring drift near the centre and rescaling the rest so a gentle lean
 * moves the ship slowly and a full lean at top speed.
 *
 * @param value - Axis reading, from -1 to 1.
 * @param deadZone - Readings this close to 0 count as 0.
 * @returns From -1 to 1: 0 inside the dead zone, rising smoothly to ±1 at full lean.
 */
export function stickAxis(value: number, deadZone: number = STICK_DEAD_ZONE): number {
  const size = Math.abs(value);
  if (size <= deadZone) return 0;
  return Math.sign(value) * Math.min(1, (size - deadZone) / (1 - deadZone));
}

/**
 * The direction a stick is pushed, for menu navigation. The stronger axis wins so a diagonal never moves two ways.
 *
 * @param x - Horizontal stick axis, from -1 (full left) to 1 (full right).
 * @param y - Vertical stick axis, from -1 (full up) to 1 (full down), as Phaser reports it.
 * @param threshold - How far the stick must be pushed (0 to 1) before it counts.
 * @returns The direction pushed, or null while neither axis is beyond the threshold.
 */
export function stickDirection(x: number, y: number, threshold = 0.5): MenuDirection | null {
  if (Math.max(Math.abs(x), Math.abs(y)) <= threshold) return null;
  // Compare the axes so only the stronger one counts; an exact tie goes to horizontal.
  if (Math.abs(x) >= Math.abs(y)) return x < 0 ? 'left' : 'right';
  return y < 0 ? 'up' : 'down';
}
