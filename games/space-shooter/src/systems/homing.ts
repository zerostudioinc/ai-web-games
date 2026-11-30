/**
 * Steering for the guided rockets: each step the rocket turns toward its target by a limited amount and flies on at a
 * steady speed. The turn grows sharper the longer the rocket flies, so it can never circle its target for ever.
 */

/** Something that flies: its position (px) and velocity (px per second). */
export interface Mover {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

/** Turn rate of a fresh rocket, radians per second. */
export const BASE_TURN_RATE = 6;
/** Extra turn rate gained per second of flight, radians per second. */
export const TURN_RATE_GROWTH = 14;

/**
 * Turns a mover toward a target and moves it on for one step.
 *
 * @param mover - The rocket; its position and velocity are modified.
 * @param targetX - Target's x, px.
 * @param targetY - Target's y, px.
 * @param speed - Speed to fly at, px per second.
 * @param ageMs - How long the rocket has been flying, ms; older rockets turn more sharply.
 * @param dtMs - Length of the step, ms.
 */
export function steerToward(mover: Mover, targetX: number, targetY: number, speed: number, ageMs: number, dtMs: number): void {
  const seconds = dtMs / 1000;
  const heading = Math.atan2(mover.vy, mover.vx);
  const wanted = Math.atan2(targetY - mover.y, targetX - mover.x);
  // Shortest signed angle from the current heading to the wanted one, in (-PI, PI].
  let turn = wanted - heading;
  while (turn > Math.PI) turn -= Math.PI * 2;
  while (turn <= -Math.PI) turn += Math.PI * 2;
  const maxTurn = (BASE_TURN_RATE + TURN_RATE_GROWTH * (ageMs / 1000)) * seconds;
  const newHeading = heading + Math.max(-maxTurn, Math.min(maxTurn, turn));
  mover.vx = Math.cos(newHeading) * speed;
  mover.vy = Math.sin(newHeading) * speed;
  // Never overshoot: a target closer than one step's travel is reached exactly.
  const distance = Math.hypot(targetX - mover.x, targetY - mover.y);
  if (distance <= speed * seconds) {
    mover.x = targetX;
    mover.y = targetY;
    return;
  }
  mover.x += mover.vx * seconds;
  mover.y += mover.vy * seconds;
}
